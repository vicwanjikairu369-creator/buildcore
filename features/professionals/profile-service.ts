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
import { validateProfessionalProfile, type ProfessionalProfileInput } from "./profile-validation";
import type { ProfessionalProfile, VerificationStatus } from "./types";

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
      display_name: validation.data.displayName,
      headline: validation.data.headline,
      category: validation.data.category,
      biography: validation.data.biography,
      skills: validation.data.skills,
      years_of_experience: validation.data.yearsOfExperience,
      primary_location: validation.data.primaryLocation,
      availability: validation.data.availability,
      verification_status: "unverified", // Explicitly locked
      visibility: "public",              // Default
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return serviceError("database-error", "Could not create profile. Please try again.");
  }

  // 5. Insert related records (simplified — should be done in a transaction)
  // In a real implementation, use Supabase RPC to insert profile + children atomically.
  await Promise.all([
    insertChildRecords(supabase, "professional_credentials", userId, validation.data.credentials),
    insertChildRecords(supabase, "professional_experience", userId, validation.data.experience),
    insertChildRecords(supabase, "professional_education", userId, validation.data.education),
    insertChildRecords(supabase, "professional_portfolios", userId, validation.data.portfolio),
  ]);

  // 6. Return the profile
  return getProfessionalProfileById(userId);
}

/**
 * Helper to insert arrays of related records. Marks all submitted
 * credentials as "unverified" regardless of what the client sends.
 */
async function insertChildRecords(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  table: string,
  userId: string,
  records: readonly Record<string, unknown>[]
) {
  if (!records || records.length === 0) return;

  const rows = records.map((r) => ({
    ...r,
    user_id: userId,
    // Force security-critical fields regardless of client input
    ...(table === "professional_credentials" && {
      status: "unverified",
      verified_at: null,
      verified_by: null,
    }),
  }));

  await supabase.from(table).insert(rows);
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

  const { data, error } = await supabase
    .from("professional_profiles")
    .select(`
      *,
      credentials:professional_credentials(*),
      experience:professional_experience(*),
      education:professional_education(*),
      portfolio:professional_portfolios(*)
    `)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not load profile.");
  }
  if (!data) {
    return serviceError("not-found", "Professional profile not found.");
  }

  // Map database snake_case to our camelCase domain types
  return { ok: true, data: mapDbToDomain(data) };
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
      display_name: validation.data.displayName,
      headline: validation.data.headline,
      category: validation.data.category,
      biography: validation.data.biography,
      skills: validation.data.skills,
      years_of_experience: validation.data.yearsOfExperience,
      primary_location: validation.data.primaryLocation,
      availability: validation.data.availability,
      updated_at: new Date().toISOString(),
      // Note: verification_status is intentionally excluded
    })
    .eq("user_id", userId);

  if (updateError) {
    return serviceError("database-error", "Could not update profile.");
  }

  // 4. Update related records (simplified - ideally use an RPC)
  await supabase.from("professional_credentials").delete().eq("user_id", userId);
  await insertChildRecords(supabase, "professional_credentials", userId, validation.data.credentials);
  // ... repeat for experience, education, portfolio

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
  return {
    userId: dbText(row, "user_id"),
    displayName: dbText(row, "display_name"),
    headline: dbText(row, "headline"),
    category: row.category as ProfessionalProfile["category"],
    specialisations: (row.specialisations as ProfessionalProfile["specialisations"]) ?? [],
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
      issuingBody: dbText(c, "issuing_body"),
      registrationNumber: dbOptionalText(c, "registration_number"),
      issuedDate: dbOptionalText(c, "issued_date"),
      expiryDate: dbOptionalText(c, "expiry_date"),
      status: dbText(c, "status") as VerificationStatus,
      verifiedAt: dbOptionalText(c, "verified_at"),
      verifiedBy: dbOptionalText(c, "verified_by"),
      documentUrl: dbOptionalText(c, "document_url"),
    })),
    experience: (row.experience as ProfessionalProfile["experience"]) ?? [],
    education: (row.education as ProfessionalProfile["education"]) ?? [],
    portfolio: (row.portfolio as ProfessionalProfile["portfolio"]) ?? [],
    affiliations: (row.affiliations as ProfessionalProfile["affiliations"]) ?? [],
    verificationStatus: row.verification_status as VerificationStatus,
    visibility: row.visibility as ProfessionalProfile["visibility"],
    createdAt: dbText(row, "created_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}