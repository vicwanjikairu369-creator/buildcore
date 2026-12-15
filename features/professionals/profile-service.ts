// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Professional Profile Service
//
// The domain service layer for professional profiles. This file:
//   1. Enforces authentication and ownership.
//   2. Validates data via profile-validation.ts.
//   3. Delegates database operations to the Supabase client.
//
// BLOCKER: The Supabase migrations for professional_profiles do not exist yet.
// The Supabase implementation below is written against the expected schema
// and will return a controlled "database-error" until migrations are applied.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import { dbArray, dbOptionalText, dbText, isDatabaseRow, type DatabaseRow } from "@/lib/supabase/row";
import { validateProfessionalProfile } from "./profile-validation";
import type { ProfessionalProfile, VerificationStatus } from "./types";
import {
  mapProfessionalProfileInput,
  profileChildUpdateValues,
  type ProfessionalProfileChildTable,
} from "./profile-persistence";

// =============================================================================
// RESULT TYPES
// =============================================================================

export type ProfileServiceErrorCode =
  | "unauthenticated"
  | "unauthorized"
  | "not-found"
  | "invalid-data"
  | "duplicate-profile"
  | "database-error";

export interface ProfileServiceError {
  readonly ok: false;
  readonly code: ProfileServiceErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type ProfileServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | ProfileServiceError;

// =============================================================================
// PRIVATE HELPERS
// =============================================================================

/**
 * Get the current authenticated user, or return null.
 * NEVER trust a userId passed from the client.
 */
async function getAuthenticatedUserId(): Promise<string | null> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) return null;
  return user.id;
}

/**
 * Internal safe error constructor.
 */
function serviceError(
  code: ProfileServiceErrorCode,
  message: string,
  issues?: readonly { path: string; message: string }[]
): ProfileServiceError {
  return { ok: false, code, message, issues };
}

// =============================================================================
// 1. CREATE PROFILE
// =============================================================================

/**
 * Create a professional profile for the currently authenticated user.
 * 
 * Security: The `userId` is derived from the server session. It is NEVER
 * accepted as a parameter.
 */
export async function createProfessionalProfile(
  input: unknown
): Promise<ProfileServiceResult<ProfessionalProfile>> {
  // 1. Authenticate
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in to create a professional profile.");
  }

  // 2. Validate input
  const validation = validateProfessionalProfile(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors in your profile.", validation.issues);
  }

  // 3. Check for existing profile (prevent duplicates)
  const supabase = await createServerClient();
  const persistence = mapProfessionalProfileInput(validation.data);
  const { data: existing, error: checkError } = await supabase
    .from("professional_profiles")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (checkError) {
    // Report the blocker gracefully rather than exposing raw Postgres errors
    return serviceError("database-error", "Unable to verify your account. Please try again later.");
  }

  if (existing) {
    return serviceError("duplicate-profile", "You already have a professional profile.");
  }

  // 4. Insert the profile
  // Note: We deliberately exclude verificationStatus, verifiedAt, etc.
  // The database will default these to "unverified".
  const { data: inserted, error: insertError } = await supabase
    .from("professional_profiles")
    .insert({
      user_id: userId,
      ...persistence.profile,
      verification_status: "unverified", // Explicitly locked
      visibility: "public",              // Default
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return serviceError("database-error", "Could not create profile. Please try again.");
  }

  const childrenSaved = await persistProfessionalProfileChildren(
    supabase,
    userId,
    persistence,
    false
  );
  if (!childrenSaved) {
    return serviceError(
      "database-error",
      "The profile was created, but some related records could not be saved."
    );
  }

  // 6. Return the profile
  return getProfessionalProfileById(userId);
}

/**
 * Helper to insert arrays of related records. Marks all submitted
 * credentials as "unverified" regardless of what the client sends.
 */
async function persistProfessionalProfileChildren(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  userId: string,
  persistence: ReturnType<typeof mapProfessionalProfileInput>,
  appendOnly: boolean
): Promise<boolean> {
  const childRows = [
    ["professional_credentials", persistence.credentials],
    ["professional_experience", persistence.experience],
    ["professional_education", persistence.education],
  ] as const;

  for (const [table, rows] of childRows) {
    if (!(await persistChildRows(supabase, table, userId, rows, appendOnly))) {
      return false;
    }
  }

  const portfolioRows = persistence.portfolio.map((item) => item.row);
  if (
    !(await persistChildRows(
      supabase,
      "professional_portfolios",
      userId,
      portfolioRows,
      appendOnly
    ))
  ) {
    return false;
  }

  const portfolioIds = persistence.portfolio.map((item) => String(item.row.id));
  if (portfolioIds.length === 0) return true;
  const { data: existingMedia, error: mediaQueryError } = await supabase
    .from("portfolio_media")
    .select("portfolio_id,type,url")
    .in("portfolio_id", portfolioIds);
  if (mediaQueryError) return false;

  const existingMediaKeys = new Set(
    (existingMedia ?? []).map((media) =>
      `${String(media.portfolio_id)}:${String(media.type)}:${String(media.url)}`
    )
  );
  const newMedia = persistence.portfolio
    .flatMap((item) => item.media)
    .filter((media) =>
      !existingMediaKeys.has(
        `${String(media.portfolio_id)}:${String(media.type)}:${String(media.url)}`
      )
    );
  if (newMedia.length === 0) return true;

  const { error: mediaInsertError } = await supabase
    .from("portfolio_media")
    .insert(newMedia);
  return !mediaInsertError;
}

async function persistChildRows(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  table: ProfessionalProfileChildTable,
  userId: string,
  rows: readonly Record<string, unknown>[],
  updateExisting: boolean
): Promise<boolean> {
  const ids = rows
    .map((row) => row.id)
    .filter((id): id is string => typeof id === "string");
  const existingIds = new Set<string>();

  if (updateExisting && ids.length > 0) {
    const { data, error: queryError } = await supabase
      .from(table)
      .select("id")
      .eq("user_id", userId)
      .in("id", ids);
    if (queryError) return false;
    for (const row of data ?? []) existingIds.add(String(row.id));
  }

  for (const row of rows) {
    const id = typeof row.id === "string" ? row.id : undefined;
    if (updateExisting && id && existingIds.has(id)) {
      const updates = profileChildUpdateValues(table, row);
      const { data, error: updateError } = await supabase
        .from(table)
        .update(updates)
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (updateError || !data) return false;
      continue;
    }

    const { error: insertError } = await supabase
      .from(table)
      .insert({ ...row, user_id: userId });
    if (insertError) return false;
  }
  return true;
}

// =============================================================================
// 2. RETRIEVE PROFILE
// =============================================================================

/**
 * Get a public professional profile by user ID.
 * Enforces visibility = "public" at the database level via RLS.
 */
export async function getProfessionalProfileById(
  userId: string
): Promise<ProfileServiceResult<ProfessionalProfile>> {
  const supabase = await createServerClient();

  const { data: profile, error: profileError } = await supabase
    .from("professional_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileError) {
    return serviceError("database-error", "Could not load profile.");
  }
  if (!profile) {
    return serviceError("not-found", "Professional profile not found.");
  }

  const [
    { data: credentials, error: credentialsError },
    { data: experience, error: experienceError },
    { data: education, error: educationError },
    { data: portfolio, error: portfolioError },
  ] = await Promise.all([
    supabase.from("professional_credentials").select("*").eq("user_id", userId),
    supabase.from("professional_experience").select("*").eq("user_id", userId),
    supabase.from("professional_education").select("*").eq("user_id", userId),
    supabase.from("professional_portfolios").select("*").eq("user_id", userId),
  ]);
  if (credentialsError || experienceError || educationError || portfolioError) {
    return serviceError("database-error", "Could not load profile records.");
  }

  const portfolioIds = (portfolio ?? []).map((item) => String(item.id));
  const mediaResult = portfolioIds.length
    ? await supabase
        .from("portfolio_media")
        .select("*")
        .in("portfolio_id", portfolioIds)
    : { data: [], error: null };
  if (mediaResult.error) {
    return serviceError("database-error", "Could not load portfolio media.");
  }

  const mediaByPortfolio = new Map<string, DatabaseRow[]>();
  for (const media of mediaResult.data ?? []) {
    const portfolioId = String(media.portfolio_id);
    mediaByPortfolio.set(portfolioId, [
      ...(mediaByPortfolio.get(portfolioId) ?? []),
      media as DatabaseRow,
    ]);
  }
  const profileWithChildren: DatabaseRow = {
    ...(profile as DatabaseRow),
    credentials: credentials ?? [],
    experience: experience ?? [],
    education: education ?? [],
    portfolio: (portfolio ?? []).map((item) => ({
      ...(item as DatabaseRow),
      media: mediaByPortfolio.get(String(item.id)) ?? [],
    })),
  };

  // Map database snake_case to our camelCase domain types
  return { ok: true, data: mapDbToDomain(profileWithChildren) };
}

/**
 * Get the currently authenticated user's own profile.
 * This bypasses the public visibility check because it's your own data.
 */
export async function getMyProfessionalProfile(): Promise<ProfileServiceResult<ProfessionalProfile>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }
  return getProfessionalProfileById(userId);
}

// =============================================================================
// 3. UPDATE PROFILE
// =============================================================================

/**
 * Update the authenticated user's professional profile.
 * 
 * Ownership is enforced by the `eq("user_id", userId)` clause, where userId
 * comes from the trusted server session (not the client).
 */
export async function updateProfessionalProfile(
  input: unknown
): Promise<ProfileServiceResult<ProfessionalProfile>> {
  // 1. Authenticate
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  // 2. Validate
  const validation = validateProfessionalProfile(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  // 3. Update the core profile
  const supabase = await createServerClient();
  const { error: updateError } = await supabase
    .from("professional_profiles")
    .update({
      ...mapProfessionalProfileInput(validation.data).profile,
      updated_at: new Date().toISOString(),
      // Note: verification_status is intentionally excluded
    })
    .eq("user_id", userId);

  if (updateError) {
    return serviceError("database-error", "Could not update profile.");
  }

  const childrenSaved = await persistProfessionalProfileChildren(
    supabase,
    userId,
    mapProfessionalProfileInput(validation.data),
    true
  );
  if (!childrenSaved) {
    return serviceError(
      "database-error",
      "The profile was updated, but some new related records could not be saved."
    );
  }

  return getProfessionalProfileById(userId);
}

// =============================================================================
// 4. PROFILE COMPLETION
// =============================================================================

export interface ProfileCompletionResult {
  readonly percentage: number;
  readonly missingFields: readonly string[];
  readonly hasVerifiedCredential: boolean;
}

/**
 * Calculate profile completion based on meaningful fields.
 * NOTE: Verified credential status is checked but does NOT count toward
 * completion percentage — a user with no credentials can still be 100% complete.
 */
export function calculateProfileCompletion(
  profile: ProfessionalProfile
): ProfileCompletionResult {
  const checks = [
    { field: "headline", weight: 10, present: !!profile.headline && profile.headline.length > 5 },
    { field: "biography", weight: 15, present: !!profile.biography && profile.biography.length > 50 },
    { field: "specialisations", weight: 10, present: profile.specialisations.length > 0 },
    { field: "skills", weight: 10, present: profile.skills.length >= 3 },
    { field: "experience", weight: 20, present: profile.experience.length > 0 },
    { field: "education", weight: 15, present: profile.education.length > 0 },
    { field: "portfolio", weight: 10, present: profile.portfolio.length > 0 },
    { field: "serviceAreas", weight: 5, present: profile.serviceAreas.length > 0 },
    { field: "avatar", weight: 5, present: !!profile.avatarUrl },
  ];

  const totalWeight = checks.reduce((sum, c) => sum + c.weight, 0);
  const achievedWeight = checks.reduce((sum, c) => sum + (c.present ? c.weight : 0), 0);

  return {
    percentage: Math.round((achievedWeight / totalWeight) * 100),
    missingFields: checks.filter(c => !c.present).map(c => c.field),
    hasVerifiedCredential: profile.credentials.some(c => c.status === "verified"),
  };
}

// =============================================================================
// 5. VISIBILITY MANAGEMENT
// =============================================================================

/**
 * Change the visibility of a professional profile. Only the owner can do this.
 */
export async function updateProfileVisibility(
  visibility: "public" | "private" | "connections-only"
): Promise<ProfileServiceResult<{ visibility: string }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const supabase = await createServerClient();
  const { error } = await supabase
    .from("professional_profiles")
    .update({ visibility })
    .eq("user_id", userId);

  if (error) {
    return serviceError("database-error", "Could not update visibility.");
  }

  return { ok: true, data: { visibility } };
}

// =============================================================================
// 6. DATA MAPPING
// =============================================================================

/**
 * Map the snake_case database row to the camelCase domain type.
 */
function mapDbToDomain(row: DatabaseRow): ProfessionalProfile {
  const specialisations = dbArray(row, "specialisations", isDatabaseRow).map((item) => ({
    id: dbOptionalText(item, "id") ?? `${String(item.category)}:${String(item.name)}`,
    category: dbText(item, "category") as ProfessionalProfile["category"],
    name: dbText(item, "name"),
    description: dbOptionalText(item, "description"),
  }));
  return {
    userId: dbText(row, "user_id"),
    displayName: dbText(row, "display_name"),
    headline: dbText(row, "headline"),
    category: row.category as ProfessionalProfile["category"],
    specialisations,
    biography: dbOptionalText(row, "biography"),
    skills: (row.skills as ProfessionalProfile["skills"]) ?? [],
    yearsOfExperience: typeof row.years_of_experience === "number" ? row.years_of_experience : undefined,
    avatarUrl: dbOptionalText(row, "avatar_url"),
    coverImageUrl: dbOptionalText(row, "cover_image_url"),
    primaryLocation: row.primary_location as ProfessionalProfile["primaryLocation"],
    serviceAreas: (row.service_areas as ProfessionalProfile["serviceAreas"]) ?? [],
    availability: row.availability as ProfessionalProfile["availability"],
    credentials: dbArray(row, "credentials", isDatabaseRow).map((c) => ({
      id: dbText(c, "id"),
      name: dbText(c, "name"),
      issuingBody: dbText(c, "issuer_name"),
      registrationNumber: dbOptionalText(c, "registration_number"),
      issuedDate: dbOptionalText(c, "issue_date"),
      expiryDate: dbOptionalText(c, "expiry_date"),
      status: dbText(c, "verification_status") as VerificationStatus,
      verifiedAt: dbOptionalText(c, "verified_at"),
      verifiedBy: dbOptionalText(c, "verified_by"),
    })),
    experience: dbArray(row, "experience", isDatabaseRow).map((item) => ({
      id: dbText(item, "id"),
      role: dbText(item, "role"),
      organisationName: dbText(item, "organisation_name"),
      organisationId: dbOptionalText(item, "organisation_id"),
      startDate: dbText(item, "start_date"),
      endDate: dbOptionalText(item, "end_date") ?? null,
      description: dbOptionalText(item, "description"),
      location: dbOptionalText(item, "location"),
      isVerified: item.is_verified === true,
    })),
    education: dbArray(row, "education", isDatabaseRow).map((item) => ({
      id: dbText(item, "id"),
      institution: dbText(item, "institution"),
      qualification: dbText(item, "qualification"),
      fieldOfStudy: dbText(item, "field_of_study"),
      startYear: typeof item.start_year === "number" ? item.start_year : undefined,
      endYear: typeof item.end_year === "number" ? item.end_year : undefined,
      isVerified: item.is_verified === true,
    })),
    portfolio: dbArray(row, "portfolio", isDatabaseRow).map((item) => ({
      id: dbText(item, "id"),
      title: dbText(item, "title"),
      description: dbText(item, "description"),
      role: dbOptionalText(item, "responsibilities") ?? dbText(item, "contribution_role"),
      projectId: dbOptionalText(item, "build_core_project_id"),
      startDate: dbOptionalText(item, "start_date"),
      endDate: dbOptionalText(item, "end_date"),
      location: dbOptionalText(item, "location"),
      mediaUrls: dbArray(item, "media", isDatabaseRow)
        .map((media) => dbOptionalText(media, "url"))
        .filter((url): url is string => url !== undefined),
    })),
    affiliations: (row.affiliations as ProfessionalProfile["affiliations"]) ?? [],
    verificationStatus: row.verification_status as VerificationStatus,
    visibility: row.visibility as ProfessionalProfile["visibility"],
    createdAt: dbText(row, "created_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}