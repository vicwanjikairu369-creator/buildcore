// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Professional Portfolio Service
//
// The domain service layer for professional portfolio operations.
//
// Security Model:
//   1. Every operation requires server-side authentication.
//   2. Ownership is enforced by deriving userId from the session, never
//      from the client.
//   3. Public retrievals rely on RLS at the database level.
//
// DATABASE DEPENDENCY (reported blocker):
//   The Supabase migrations for `professional_portfolios` and
//   `portfolio_media` do not exist yet. The repository implementation
//   below is written against the expected schema and will return a
//   controlled `database-error` until migrations are applied.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import { dbArray, dbBoolean, dbOptionalText, dbText, isDatabaseRow, type DatabaseRow } from "@/lib/supabase/row";
import { 
  validateCreatePortfolioEntry, 
  validateUpdatePortfolioEntry 
} from "./portfolio-validation";
import type {
  PortfolioEntry,
  CreatePortfolioEntryInput,
  UpdatePortfolioEntryInput,
  PortfolioCollection,
  PortfolioSummary,
  PortfolioVerificationStatus,
} from "./portfolio-types";

// =============================================================================
// RESULT TYPES
// =============================================================================

export type PortfolioServiceErrorCode =
  | "unauthenticated"
  | "unauthorized"
  | "not-found"
  | "invalid-data"
  | "database-error";

export interface PortfolioServiceError {
  readonly ok: false;
  readonly code: PortfolioServiceErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type PortfolioServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | PortfolioServiceError;

// =============================================================================
// PRIVATE HELPERS
// =============================================================================

async function getAuthenticatedUserId(): Promise<string | null> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user.id;
}

function serviceError(
  code: PortfolioServiceErrorCode,
  message: string,
  issues?: readonly { path: string; message: string }[]
): PortfolioServiceError {
  return { ok: false, code, message, issues };
}

/**
 * Row-level map from Supabase snake_case to domain camelCase.
 * Written against the intended schema (professional_portfolios + portfolio_media).
 */
function mapDbToDomain(row: DatabaseRow): PortfolioEntry {
  return {
    id: dbText(row, "id"),
    userId: dbText(row, "user_id"),
    buildCoreProjectId: dbOptionalText(row, "build_core_project_id"),
    title: dbText(row, "title"),
    description: dbText(row, "description"),
    category: row.category as PortfolioEntry["category"],
    status: row.status as PortfolioEntry["status"],
    contributionRole: row.contribution_role as PortfolioEntry["contributionRole"],
    responsibilities: dbOptionalText(row, "responsibilities"),
    skillsDemonstrated: (row.skills_demonstrated as readonly string[] | undefined) ?? [],
    toolsUsed: (row.tools_used as readonly string[] | undefined) ?? undefined,
    startDate: dbOptionalText(row, "start_date"),
    endDate: dbOptionalText(row, "end_date"),
    location: dbOptionalText(row, "location"),
    country: dbOptionalText(row, "country"),
    associatedOrganisation: dbOptionalText(row, "associated_organisation_id")
      ? { id: dbText(row, "associated_organisation_id"), name: dbText(row, "associated_organisation_name") }
      : dbOptionalText(row, "associated_organisation_name")
        ? { name: dbText(row, "associated_organisation_name") }
        : undefined,
    media: dbArray(row, "portfolio_media", isDatabaseRow).map((m) => ({
      id: dbText(m, "id"),
      type: dbText(m, "type") as PortfolioEntry["media"][number]["type"],
      url: dbText(m, "url"),
      thumbnailUrl: dbOptionalText(m, "thumbnail_url"),
      title: dbOptionalText(m, "title"),
      description: dbOptionalText(m, "description"),
      mimeType: dbOptionalText(m, "mime_type"),
      fileSize: typeof m.file_size === "number" ? m.file_size : undefined,
      isPublic: dbBoolean(m, "is_public"),
    })),
    // SECURITY: These fields are DB-controlled, never client-controlled.
    verificationStatus: row.verification_status as PortfolioVerificationStatus,
    verifiedAt: dbOptionalText(row, "verified_at"),
    verifiedBy: dbOptionalText(row, "verified_by"),
    visibility: row.visibility as PortfolioEntry["visibility"],
    createdAt: dbText(row, "created_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}

// =============================================================================
// 1. CREATE PORTFOLIO ENTRY
// =============================================================================

/**
 * Create a new portfolio entry for the authenticated professional.
 * The client CANNOT specify userId, verificationStatus, or verifiedAt.
 */
export async function createPortfolioEntry(
  input: unknown
): Promise<PortfolioServiceResult<PortfolioEntry>> {
  // 1. Authenticate
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in to create a portfolio entry.");
  }

  // 2. Validate
  const validation = validateCreatePortfolioEntry(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors in your portfolio entry.", validation.issues);
  }

  // 3. Insert (security-critical fields forced server-side)
  const supabase = await createServerClient();
  const { data: inserted, error: insertError } = await supabase
    .from("professional_portfolios")
    .insert({
      user_id: userId, // ALWAYS from session, never from client
      title: validation.data.title,
      description: validation.data.description,
      category: validation.data.category,
      status: validation.data.status,
      contribution_role: validation.data.contributionRole,
      responsibilities: validation.data.responsibilities,
      skills_demonstrated: validation.data.skillsDemonstrated,
      tools_used: validation.data.toolsUsed,
      start_date: validation.data.startDate,
      end_date: validation.data.endDate,
      location: validation.data.location,
      country: validation.data.country,
      associated_organisation_id: validation.data.associatedOrganisation?.id,
      associated_organisation_name: validation.data.associatedOrganisation?.name,
      visibility: validation.data.visibility,
      // Locked fields:
      verification_status: "self-reported",
      verified_at: null,
      verified_by: null,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    // Do not leak raw Postgres errors
    return serviceError("database-error", "Could not create portfolio entry. Please try again.");
  }

  // 4. Insert media (as children)
  if (validation.data.media && validation.data.media.length > 0) {
    const mediaRows = validation.data.media.map((m) => ({
      portfolio_id: inserted.id,
      type: m.type,
      url: m.url,
      thumbnail_url: m.thumbnailUrl,
      title: m.title,
      description: m.description,
      mime_type: m.mimeType,
      file_size: m.fileSize,
      is_public: m.isPublic,
    }));
    const { error: mediaError } = await supabase.from("portfolio_media").insert(mediaRows);
    if (mediaError) {
      // Roll back the parent insert to avoid orphaned rows
      await supabase.from("professional_portfolios").delete().eq("id", inserted.id);
      return serviceError("database-error", "Could not save portfolio media. Please try again.");
    }
  }

  // 5. Return the full record
  return getPortfolioEntry(inserted.id);
}

// =============================================================================
// 2. GET PORTFOLIO ENTRY (public or owner)
// =============================================================================

/**
 * Retrieve a single portfolio entry by ID. RLS enforces visibility:
 *   * Public entries: visible to anyone.
 *   * Private entries: visible only to the owner.
 *   * Restricted entries: visible only to owner (until permissions model exists).
 */
export async function getPortfolioEntry(
  entryId: string
): Promise<PortfolioServiceResult<PortfolioEntry>> {
  if (!entryId || typeof entryId !== "string") {
    return serviceError("invalid-data", "Invalid portfolio entry ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_portfolios")
    .select(`*, portfolio_media(*)`)
    .eq("id", entryId)
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not load portfolio entry.");
  }
  if (!data) {
    return serviceError("not-found", "Portfolio entry not found or not accessible.");
  }

  return { ok: true, data: mapDbToDomain(data) };
}

// =============================================================================
// 3. LIST PORTFOLIO ENTRIES FOR A PROFESSIONAL
// =============================================================================

/**
 * Retrieve the complete portfolio collection for a professional.
 * - If the caller is the owner: returns all entries (public, private, restricted).
 * - If the caller is a public visitor: returns only public entries (via RLS).
 */
export async function getPortfolioCollection(
  userId: string
): Promise<PortfolioServiceResult<PortfolioCollection>> {
  if (!userId || typeof userId !== "string") {
    return serviceError("invalid-data", "Invalid user ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_portfolios")
    .select(`*, portfolio_media(*)`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    return serviceError("database-error", "Could not load portfolio.");
  }

  const entries = (data || []).map(mapDbToDomain);

  // Aggregate metadata
  const skillsSet = new Set<string>();
  const categoriesSet = new Set<string>();
  let confirmedCount = 0;

  for (const entry of entries) {
    entry.skillsDemonstrated.forEach((s) => skillsSet.add(s));
    categoriesSet.add(entry.category);
    if (entry.verificationStatus === "confirmed") confirmedCount++;
  }

  return {
    ok: true,
    data: {
      userId,
      entries,
      totalEntries: entries.length,
      confirmedEntries: confirmedCount,
      aggregatedSkills: Array.from(skillsSet),
      categoriesUsed: Array.from(categoriesSet),
    },
  };
}

// =============================================================================
// 4. UPDATE PORTFOLIO ENTRY
// =============================================================================

/**
 * Update an existing portfolio entry.
 * Ownership enforced via `.eq("user_id", userId)` — even if the client
 * supplies a different ID, RLS blocks it AND the query condition prevents
 * the update from affecting rows we don't own.
 */
export async function updatePortfolioEntry(
  entryId: string,
  input: unknown
): Promise<PortfolioServiceResult<PortfolioEntry>> {
  // 1. Authenticate
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  // 2. Validate (partial)
  const validation = validateUpdatePortfolioEntry(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  // 3. Build the update payload — only fields the client is allowed to touch.
  // SECURITY: Excluded fields: user_id, verification_status, verified_at,
  // verified_by, created_at, build_core_project_id.
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (validation.data.title !== undefined) updates.title = validation.data.title;
  if (validation.data.description !== undefined) updates.description = validation.data.description;
  if (validation.data.category !== undefined) updates.category = validation.data.category;
  if (validation.data.status !== undefined) updates.status = validation.data.status;
  if (validation.data.contributionRole !== undefined) updates.contribution_role = validation.data.contributionRole;
  if (validation.data.responsibilities !== undefined) updates.responsibilities = validation.data.responsibilities;
  if (validation.data.skillsDemonstrated !== undefined) updates.skills_demonstrated = validation.data.skillsDemonstrated;
  if (validation.data.toolsUsed !== undefined) updates.tools_used = validation.data.toolsUsed;
  if (validation.data.startDate !== undefined) updates.start_date = validation.data.startDate;
  if (validation.data.endDate !== undefined) updates.end_date = validation.data.endDate;
  if (validation.data.location !== undefined) updates.location = validation.data.location;
  if (validation.data.country !== undefined) updates.country = validation.data.country;
  if (validation.data.visibility !== undefined) updates.visibility = validation.data.visibility;
  if (validation.data.associatedOrganisation !== undefined) {
    updates.associated_organisation_id = validation.data.associatedOrganisation.id;
    updates.associated_organisation_name = validation.data.associatedOrganisation.name;
  }

  // 4. Apply update with ownership enforced
  const supabase = await createServerClient();
  const { data: updated, error } = await supabase
    .from("professional_portfolios")
    .update(updates)
    .eq("id", entryId)
    .eq("user_id", userId) // Ownership enforcement
    .select()
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not update portfolio entry.");
  }
  if (!updated) {
    // Either entry doesn't exist, or user doesn't own it
    return serviceError("unauthorized", "Portfolio entry not found, or you don't have permission to update it.");
  }

  // 5. If media array was provided, replace it (full replace strategy)
  if (validation.data.media !== undefined) {
    await supabase.from("portfolio_media").delete().eq("portfolio_id", entryId);
    if (validation.data.media.length > 0) {
      const mediaRows = validation.data.media.map((m) => ({
        portfolio_id: entryId,
        type: m.type,
        url: m.url,
        thumbnail_url: m.thumbnailUrl,
        title: m.title,
        description: m.description,
        mime_type: m.mimeType,
        file_size: m.fileSize,
        is_public: m.isPublic,
      }));
      await supabase.from("portfolio_media").insert(mediaRows);
    }
  }

  // 6. Return full refreshed record
  return getPortfolioEntry(entryId);
}

// =============================================================================
// 5. DELETE / ARCHIVE PORTFOLIO ENTRY
// =============================================================================

/**
 * Permanently delete a portfolio entry (and its media).
 * Ownership enforced via user_id filter. RLS enforces at DB level too.
 */
export async function deletePortfolioEntry(
  entryId: string
): Promise<PortfolioServiceResult<{ deletedId: string }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const supabase = await createServerClient();
  const { data: deleted, error } = await supabase
    .from("professional_portfolios")
    .delete()
    .eq("id", entryId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not delete portfolio entry.");
  }
  if (!deleted) {
    return serviceError("unauthorized", "Portfolio entry not found, or you don't have permission to delete it.");
  }

  return { ok: true, data: { deletedId: deleted.id } };
}

// =============================================================================
// 6. PUBLIC PORTFOLIO SUMMARIES (for profile pages)
// =============================================================================

/**
 * Retrieve lightweight portfolio summaries for public display.
 * Only public entries are returned (RLS enforces for non-owners).
 * Private and restricted entries are never included.
 */
export async function getPublicPortfolioSummaries(
  userId: string
): Promise<PortfolioServiceResult<readonly PortfolioSummary[]>> {
  if (!userId || typeof userId !== "string") {
    return serviceError("invalid-data", "Invalid user ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_portfolios")
    .select(`
      id, title, category, contribution_role, status, verification_status,
      start_date, end_date,
      portfolio_media(thumbnail_url, url, is_public)
    `)
    .eq("user_id", userId)
    .eq("visibility", "public")
    .order("created_at", { ascending: false });

  if (error) {
    return serviceError("database-error", "Could not load public portfolio.");
  }

  const summaries: PortfolioSummary[] = (data || []).map((row: DatabaseRow) => {
    // Pick the first public media item's thumbnail (or url) as the primary image
    const publicMedia = dbArray(row, "portfolio_media", isDatabaseRow).filter((m) => dbBoolean(m, "is_public"));
    const firstMedia = publicMedia[0];
    const primaryThumbnailUrl = firstMedia
      ? dbOptionalText(firstMedia, "thumbnail_url") ?? dbOptionalText(firstMedia, "url")
      : undefined;

    return {
      id: dbText(row, "id"),
      title: dbText(row, "title"),
      category: row.category as PortfolioSummary["category"],
      contributionRole: row.contribution_role as PortfolioSummary["contributionRole"],
      status: row.status as PortfolioSummary["status"],
      verificationStatus: row.verification_status as PortfolioVerificationStatus,
      primaryThumbnailUrl,
      startDate: dbOptionalText(row, "start_date"),
      endDate: dbOptionalText(row, "end_date"),
    };
  });

  return { ok: true, data: summaries };
}