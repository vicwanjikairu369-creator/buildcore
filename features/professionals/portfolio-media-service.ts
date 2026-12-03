// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Portfolio Media Service
//
// Manages media *references* on professional portfolio entries.
//
// DESIGN PRINCIPLE (read this before modifying):
//   This service NEVER uploads to Cloudinary and NEVER deletes Cloudinary
//   assets. It only manages the association between an uploaded asset
//   (already hosted on Cloudinary or Supabase Storage) and a portfolio entry.
//
// Upload flow (owned by a separate API route — not this file):
//   1. Client requests a signed upload from /api/media/sign
//   2. Client uploads directly to Cloudinary
//   3. Client calls portfolio actions with the resulting secure URL
//   4. THIS SERVICE attaches that URL as a PortfolioMedia reference.
//
// DEPENDENCIES / BLOCKERS:
//   * portfolio_media migration does not exist yet (same blocker as File 173).
//   * Cloudinary upload route does not exist yet — media URLs must be supplied.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import { dbOptionalText, dbText, dbNumber, dbBoolean, type DatabaseRow } from "@/lib/supabase/row";
import type {
  PortfolioEntry,
  PortfolioMedia,
  PortfolioMediaType,
} from "./portfolio-types";
import type {
  PortfolioServiceError,
  PortfolioServiceResult,
} from "./portfolio-service";

// =============================================================================
// CONSTANTS
// =============================================================================

/** Maximum media items per portfolio entry (matches validation cap). */
const MAX_MEDIA_PER_ENTRY = 20;

/**
 * Allowed media types — must match the union in portfolio-types.ts.
 * Kept here so the service can validate independently of Zod.
 */
const ALLOWED_MEDIA_TYPES: readonly PortfolioMediaType[] = [
  "photograph",
  "visualisation",
  "drawing",
  "rendering",
  "video",
  "document",
] as const;

// =============================================================================
// PRIVATE HELPERS
// =============================================================================

async function getAuthenticatedUserId(): Promise<string | null> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user.id;
}

function mediaError(
  code: PortfolioServiceError["code"],
  message: string
): PortfolioServiceError {
  return { ok: false, code, message };
}

/**
 * Verify the caller owns the portfolio entry they are trying to modify.
 * Returns the entry's owner userId if found, or an error.
 */
async function verifyEntryOwnership(
  entryId: string,
  userId: string
): Promise<{ ok: true; ownerId: string } | PortfolioServiceError> {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_portfolios")
    .select("user_id")
    .eq("id", entryId)
    .maybeSingle();

  if (error) {
    return mediaError("database-error", "Could not verify portfolio entry.");
  }
  if (!data) {
    return mediaError("not-found", "Portfolio entry not found.");
  }
  if (data.user_id !== userId) {
    return mediaError("unauthorized", "You do not own this portfolio entry.");
  }
  return { ok: true, ownerId: data.user_id };
}

/**
 * Sanitise a media attachment payload before insertion.
 * Enforces type allowlist and strips fields the client must not control.
 */
function sanitiseMediaPayload(
  raw: unknown
): { ok: true; value: Omit<PortfolioMedia, "id"> } | PortfolioServiceError {
  if (typeof raw !== "object" || raw === null) {
    return mediaError("invalid-data", "Media payload must be an object.");
  }

  const m = raw as Record<string, unknown>;

  // Type check
  if (typeof m.type !== "string" || !ALLOWED_MEDIA_TYPES.includes(m.type as PortfolioMediaType)) {
    return mediaError(
      "invalid-data",
      `Invalid media type. Allowed: ${ALLOWED_MEDIA_TYPES.join(", ")}.`
    );
  }

  // URL check — must be an HTTP(S) URL. We do NOT verify the asset exists.
  if (typeof m.url !== "string" || !/^https?:\/\//i.test(m.url)) {
    return mediaError("invalid-data", "Media URL must be a valid HTTP(S) URL.");
  }

  // Optional thumbnail
  if (m.thumbnailUrl !== undefined && (typeof m.thumbnailUrl !== "string" || !/^https?:\/\//i.test(m.thumbnailUrl))) {
    return mediaError("invalid-data", "Thumbnail URL must be a valid HTTP(S) URL.");
  }

  return {
    ok: true,
    value: {
      type: m.type as PortfolioMediaType,
      url: m.url as string,
      thumbnailUrl: m.thumbnailUrl as string | undefined,
      title: typeof m.title === "string" ? m.title.trim().slice(0, 150) : undefined,
      description:
        typeof m.description === "string" ? m.description.trim().slice(0, 500) : undefined,
      mimeType: typeof m.mimeType === "string" ? m.mimeType : undefined,
      fileSize: typeof m.fileSize === "number" ? m.fileSize : undefined,
      isPublic: typeof m.isPublic === "boolean" ? m.isPublic : true,
    },
  };
}

// =============================================================================
// 1. ATTACH MEDIA
// =============================================================================

/**
 * Attach a single media reference to a portfolio entry.
 *
 * The client supplies a URL that was produced by the existing upload flow.
 * This service does NOT contact Cloudinary; it trusts the URL is a valid
 * delivery URL from an authorised upload.
 *
 * Ownership is enforced: only the portfolio owner can attach media.
 */
export async function attachMediaToPortfolio(
  entryId: string,
  rawMedia: unknown
): Promise<PortfolioServiceResult<PortfolioMedia>> {
  // 1. Authenticate
  const userId = await getAuthenticatedUserId();
  if (!userId) return mediaError("unauthenticated", "You must be logged in.");

  // 2. Verify ownership of the entry
  const ownership = await verifyEntryOwnership(entryId, userId);
  if ("ok" in ownership && !ownership.ok) return ownership;

  // 3. Sanitise the media payload
  const sanitised = sanitiseMediaPayload(rawMedia);
  if ("ok" in sanitised && !sanitised.ok) return sanitised;
  if (!("ok" in sanitised) || !sanitised.ok) {
    return mediaError("invalid-data", "Invalid media payload.");
  }

  // 4. Enforce per-entry cap
  const supabase = await createServerClient();
  const { count, error: countError } = await supabase
    .from("portfolio_media")
    .select("id", { count: "exact", head: true })
    .eq("portfolio_id", entryId);

  if (countError) return mediaError("database-error", "Could not verify media count.");
  if ((count ?? 0) >= MAX_MEDIA_PER_ENTRY) {
    return mediaError(
      "invalid-data",
      `Maximum ${MAX_MEDIA_PER_ENTRY} media items per portfolio entry.`
    );
  }

  // 5. Reject duplicate URL on the same entry
  const { data: existing } = await supabase
    .from("portfolio_media")
    .select("id")
    .eq("portfolio_id", entryId)
    .eq("url", sanitised.value.url)
    .maybeSingle();

  if (existing) {
    return mediaError("invalid-data", "This media URL is already attached to this entry.");
  }

  // 6. Insert
  const { data: inserted, error: insertError } = await supabase
    .from("portfolio_media")
    .insert({
      portfolio_id: entryId,
      type: sanitised.value.type,
      url: sanitised.value.url,
      thumbnail_url: sanitised.value.thumbnailUrl,
      title: sanitised.value.title,
      description: sanitised.value.description,
      mime_type: sanitised.value.mimeType,
      file_size: sanitised.value.fileSize,
      is_public: sanitised.value.isPublic,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return mediaError("database-error", "Could not attach media. Please try again.");
  }

  return {
    ok: true,
    data: {
      id: inserted.id,
      type: inserted.type as PortfolioMediaType,
      url: inserted.url,
      thumbnailUrl: inserted.thumbnail_url ?? undefined,
      title: inserted.title ?? undefined,
      description: inserted.description ?? undefined,
      mimeType: inserted.mime_type ?? undefined,
      fileSize: inserted.file_size ?? undefined,
      isPublic: inserted.is_public,
    },
  };
}

// =============================================================================
// 2. LIST MEDIA FOR AN ENTRY
// =============================================================================

/**
 * Retrieve all media for a portfolio entry.
 *
 * Visibility: if the caller is the owner, ALL media is returned (including
 * private). For non-owners, RLS on the parent entry controls access — if
 * they can read the entry at all, they see only public media.
 */
export async function listMediaForEntry(
  entryId: string
): Promise<PortfolioServiceResult<readonly PortfolioMedia[]>> {
  if (!entryId || typeof entryId !== "string") {
    return mediaError("invalid-data", "Invalid entry ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("portfolio_media")
    .select("*")
    .eq("portfolio_id", entryId)
    .order("created_at", { ascending: true });

  if (error) {
    return mediaError("database-error", "Could not load portfolio media.");
  }

  const media: PortfolioMedia[] = (data || []).map((m: DatabaseRow) => ({
    id: dbText(m, "id"),
    type: m.type as PortfolioMediaType,
    url: dbText(m, "url"),
    thumbnailUrl: dbOptionalText(m, "thumbnail_url"),
    title: dbOptionalText(m, "title"),
    description: dbOptionalText(m, "description"),
    mimeType: dbOptionalText(m, "mime_type"),
    fileSize: dbNumber(m, "file_size"),
    isPublic: dbBoolean(m, "is_public"),
  }));

  return { ok: true, data: media };
}

// =============================================================================
// 3. UPDATE MEDIA METADATA
// =============================================================================

/**
 * Update metadata fields on an existing media reference.
 * The URL and type cannot be changed — only descriptive fields.
 */
export async function updateMediaMetadata(
  mediaId: string,
  updates: Partial<Pick<PortfolioMedia, "title" | "description" | "isPublic">>
): Promise<PortfolioServiceResult<PortfolioMedia>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return mediaError("unauthenticated", "You must be logged in.");

  // Verify media belongs to an entry owned by the user
  const supabase = await createServerClient();
  const { data: mediaRow, error: fetchError } = await supabase
    .from("portfolio_media")
    .select("portfolio_id, professional_portfolios!inner(user_id)")
    .eq("id", mediaId)
    .maybeSingle();

  if (fetchError) return mediaError("database-error", "Could not verify media ownership.");
  if (!mediaRow) return mediaError("not-found", "Media not found.");

  // Supabase returns nested joins as arrays or objects depending on the config.
  const relation = (mediaRow as Record<string, unknown>).professional_portfolios;
  const ownerId = Array.isArray(relation)
    ? (relation[0] as Record<string, unknown> | undefined)?.user_id
    : (relation as Record<string, unknown> | undefined)?.user_id;

  if (ownerId !== userId) {
    return mediaError("unauthorized", "You do not own this media.");
  }

  // Build a whitelisted update payload
  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title?.trim().slice(0, 150);
  if (updates.description !== undefined) payload.description = updates.description?.trim().slice(0, 500);
  if (updates.isPublic !== undefined) payload.is_public = updates.isPublic;

  if (Object.keys(payload).length === 0) {
    return mediaError("invalid-data", "No valid fields to update.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("portfolio_media")
    .update(payload)
    .eq("id", mediaId)
    .select()
    .single();

  if (updateError || !updated) {
    return mediaError("database-error", "Could not update media metadata.");
  }

  return {
    ok: true,
    data: {
      id: updated.id,
      type: updated.type as PortfolioMediaType,
      url: updated.url,
      thumbnailUrl: updated.thumbnail_url ?? undefined,
      title: updated.title ?? undefined,
      description: updated.description ?? undefined,
      mimeType: updated.mime_type ?? undefined,
      fileSize: updated.file_size ?? undefined,
      isPublic: updated.is_public,
    },
  };
}

// =============================================================================
// 4. DETACH MEDIA (safe removal)
// =============================================================================

/**
 * Remove a media reference from a portfolio entry.
 *
 * IMPORTANT: This does NOT delete the underlying Cloudinary asset.
 * Portfolio references are often shared (the same asset may appear on
 * multiple entries or profiles). The Cloudinary asset lifecycle is
 * managed separately, only when it is confirmed exclusive.
 */
export async function detachMediaFromPortfolio(
  mediaId: string
): Promise<PortfolioServiceResult<{ detachedId: string; assetPreserved: true }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return mediaError("unauthenticated", "You must be logged in.");

  const supabase = await createServerClient();

  // Verify ownership through the join before deletion
  const { data: mediaRow, error: fetchError } = await supabase
    .from("portfolio_media")
    .select("portfolio_id, professional_portfolios!inner(user_id)")
    .eq("id", mediaId)
    .maybeSingle();

  if (fetchError) return mediaError("database-error", "Could not verify media ownership.");
  if (!mediaRow) return mediaError("not-found", "Media not found.");

  const relation = (mediaRow as Record<string, unknown>).professional_portfolios;
  const ownerId = Array.isArray(relation)
    ? (relation[0] as Record<string, unknown> | undefined)?.user_id
    : (relation as Record<string, unknown> | undefined)?.user_id;

  if (ownerId !== userId) {
    return mediaError("unauthorized", "You do not own this media.");
  }

  const { error: deleteError } = await supabase
    .from("portfolio_media")
    .delete()
    .eq("id", mediaId);

  if (deleteError) {
    return mediaError("database-error", "Could not detach media.");
  }

  // NOTE: The Cloudinary asset is intentionally preserved. Detaching only
  // removes the association. Asset lifecycle is a separate concern.
  return { ok: true, data: { detachedId: mediaId, assetPreserved: true } };
}

// =============================================================================
// 5. REORDER MEDIA (optional; only if the schema supports `sort_order`)
// =============================================================================

/**
 * Reorder media for a portfolio entry.
 *
 * NOTE: This function requires a `sort_order` column on `portfolio_media`.
 * If your migration does not include that column, this function will return
 * a controlled database-error until the column is added. We do NOT fall back
 * to client-side ordering.
 */
export async function reorderMedia(
  entryId: string,
  orderedMediaIds: readonly string[]
): Promise<PortfolioServiceResult<{ count: number }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return mediaError("unauthenticated", "You must be logged in.");

  const ownership = await verifyEntryOwnership(entryId, userId);
  if ("ok" in ownership && !ownership.ok) return ownership;

  if (!Array.isArray(orderedMediaIds) || orderedMediaIds.length === 0) {
    return mediaError("invalid-data", "orderedMediaIds must be a non-empty array.");
  }

  const supabase = await createServerClient();

  // Verify all IDs belong to this entry
  const { data: existing, error: fetchError } = await supabase
    .from("portfolio_media")
    .select("id")
    .eq("portfolio_id", entryId);

  if (fetchError) return mediaError("database-error", "Could not verify media.");

  const existingIds = new Set((existing || []).map((r: Record<string, unknown>) => r.id));
  if (orderedMediaIds.length !== existingIds.size) {
    return mediaError("invalid-data", "The ordered list must contain exactly all media items for this entry.");
  }
  for (const id of orderedMediaIds) {
    if (!existingIds.has(id)) {
      return mediaError("invalid-data", `Media ${id} does not belong to this entry.`);
    }
  }

  // Update each row with its new position
  for (let i = 0; i < orderedMediaIds.length; i++) {
    const { error } = await supabase
      .from("portfolio_media")
      .update({ sort_order: i })
      .eq("id", orderedMediaIds[i])
      .eq("portfolio_id", entryId);
    if (error) {
      return mediaError("database-error", "Could not reorder media.");
    }
  }

  return { ok: true, data: { count: orderedMediaIds.length } };
}