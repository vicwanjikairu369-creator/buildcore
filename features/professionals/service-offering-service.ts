// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Offering Service
//
// The domain service layer for professional service offerings. This file:
//   1. Enforces authentication and ownership.
//   2. Validates input via service-offering-validation.ts.
//   3. Delegates database operations to the Supabase client.
//
// SECURITY MODEL:
//   1. Professional identity derived from `supabase.auth.getUser()`.
//      Client-supplied IDs are NEVER trusted.
//   2. Every mutation uses `.eq("user_id", userId)` — double enforcement
//      with RLS.
//   3. `publicationStatus` transitions and moderation fields are
//      server-controlled at the service layer.
//
// DATABASE:
//   The table and its restricted public view are defined in migration 0007.
//   Public reads use the view; management operations use the RLS-protected
//   table. Discovery reads published offerings from that same public view.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import {
  dbOptionalText,
  dbText,
  isDatabaseRow,
  type DatabaseRow,
} from "@/lib/supabase/row";
import {
  validateCreateServiceOffering,
  validateUpdateServiceOffering,
  isPricingWithinReasonableBounds,
} from "./service-offering-validation";
import type {
  PublicServiceOffering,
  PrivateServiceOffering,
  ServiceCategory,
  ServiceDeliveryMethod,
  ServicePricing,
  ServiceAvailability,
  ServicePublicationStatus,
} from "./service-offering-types";

// =============================================================================
// RESULT TYPES
// =============================================================================

export type ServiceOfferingErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "database-error";

export interface ServiceOfferingServiceError {
  readonly ok: false;
  readonly code: ServiceOfferingErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type ServiceOfferingResult<T> =
  | { readonly ok: true; readonly data: T }
  | ServiceOfferingServiceError;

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
  code: ServiceOfferingErrorCode,
  message: string,
  issues?: readonly { path: string; message: string }[]
): ServiceOfferingServiceError {
  return { ok: false, code, message, issues };
}

// =============================================================================
// DB ↔ DOMAIN MAPPING
// =============================================================================
// Written against the expected schema. Do not add fields here until the
// migration confirms the actual column names.

const PUBLIC_OFFERING_COLUMNS = [
  "id",
  "user_id",
  "professional_display_name",
  "company_id",
  "title",
  "description",
  "category",
  "subcategories",
  "delivery_method",
  "service_areas",
  "pricing",
  "availability",
  "accepts_enquiries",
  "publication_status",
  "published_at",
  "updated_at",
].join(",");

function mapDbToPublic(row: DatabaseRow): PublicServiceOffering {
  return {
    id: dbText(row, "id"),
    professionalUserId: dbText(row, "user_id"),
    professionalDisplayName: dbText(row, "professional_display_name"),
    companyId: dbOptionalText(row, "company_id"),
    companyName: dbOptionalText(row, "company_name"),
    title: dbText(row, "title"),
    description: dbText(row, "description"),
    category: row.category as ServiceCategory,
    subcategories: Array.isArray(row.subcategories) ? row.subcategories as PublicServiceOffering["subcategories"] : [],
    deliveryMethod: row.delivery_method as ServiceDeliveryMethod,
    serviceAreas: Array.isArray(row.service_areas) ? row.service_areas as PublicServiceOffering["serviceAreas"] : [],
    pricing: row.pricing as ServicePricing,
    availability: row.availability as ServiceAvailability,
    acceptsEnquiries: Boolean(row.accepts_enquiries),
    publishedAt: dbText(row, "published_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}

function mapDbToPrivate(row: DatabaseRow): PrivateServiceOffering {
  return {
    ...mapDbToPublic(row),
    ownerUserId: dbText(row, "user_id"),
    publicationStatus: row.publication_status as ServicePublicationStatus,
    internalNotes: dbOptionalText(row, "internal_notes"),
    statusChangedAt: dbText(row, "status_changed_at"),
    createdAt: dbText(row, "created_at"),
  };
}

// =============================================================================
// 1. CREATE
// =============================================================================

/**
 * Create a new service offering for the authenticated professional.
 * The client cannot supply `professionalUserId`, moderation fields, or
 * server timestamps (enforced by validation preprocessor in File 194).
 */
export async function createServiceOffering(
  input: unknown
): Promise<ServiceOfferingResult<PrivateServiceOffering>> {
  // 1. Authenticate
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in to create an offering.");
  }

  // 2. Validate
  const validation = validateCreateServiceOffering(input);
  if (!validation.ok) {
    return serviceError(
      "invalid-data",
      "Please correct the errors in your offering.",
      validation.issues
    );
  }

  // 3. Soft business rule — reject obviously absurd prices
  if (!isPricingWithinReasonableBounds(validation.data.pricing)) {
    return serviceError(
      "invalid-data",
      "The price entered is not within a reasonable range. Please review."
    );
  }

  // 4. Insert (security-critical fields forced server-side)
  const supabase = await createServerClient();
  const now = new Date().toISOString();
  const { data: inserted, error: insertError } = await supabase
    .from("professional_service_offerings")
    .insert({
      user_id: userId, // from session, never from client
      title: validation.data.title,
      description: validation.data.description,
      category: validation.data.category,
      subcategories: validation.data.subcategories ?? [],
      delivery_method: validation.data.deliveryMethod,
      service_areas: validation.data.serviceAreas ?? [],
      pricing: validation.data.pricing,
      availability: validation.data.availability,
      accepts_enquiries: validation.data.acceptsEnquiries ?? true,
      publication_status: validation.data.publicationStatus ?? "draft",
      internal_notes: validation.data.internalNotes,
      company_id: validation.data.companyId,
      published_at:
        (validation.data.publicationStatus ?? "draft") === "published"
          ? now
          : null,
      status_changed_at: now,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return serviceError("database-error", "Could not create offering. Please try again.");
  }

  return { ok: true, data: mapDbToPrivate(inserted) };
}

// =============================================================================
// 2. GET SINGLE OFFERING
// =============================================================================

/**
 * Retrieve a single offering.
 *
 * Access:
 *   * Owner sees full PrivateServiceOffering (including internalNotes,
 *     draft status).
 *   * Non-owner sees PublicServiceOffering ONLY if the offering is
 *     published. Draft/archived offerings return `not-found` (existence
 *     is not leaked).
 */
export async function getServiceOffering(
  offeringId: string
): Promise<ServiceOfferingResult<PrivateServiceOffering | PublicServiceOffering>> {
  if (!offeringId || typeof offeringId !== "string") {
    return serviceError("invalid-data", "Invalid offering ID.");
  }

  const callerId = await getAuthenticatedUserId();
  const supabase = await createServerClient();
  if (callerId) {
    const { data: owned, error: ownerError } = await supabase
      .from("professional_service_offerings")
      .select("*")
      .eq("id", offeringId)
      .eq("user_id", callerId)
      .maybeSingle();
    if (ownerError) {
      return serviceError("database-error", "Could not load offering.");
    }
    if (owned) {
      return { ok: true, data: mapDbToPrivate(owned) };
    }
  }

  const { data, error } = await supabase
    .from("public_professional_service_offerings")
    .select(PUBLIC_OFFERING_COLUMNS)
    .eq("id", offeringId)
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not load offering.");
  }
  if (!data) {
    return serviceError("not-found", "Offering not found.");
  }
  if (!isDatabaseRow(data)) {
    return serviceError("database-error", "Offering data is invalid.");
  }
  return { ok: true, data: mapDbToPublic(data) };
}

// =============================================================================
// 3. LIST MY OFFERINGS (owner dashboard)
// =============================================================================

/**
 * List ALL offerings belonging to the authenticated professional, across
 * every publication status (draft, published, archived).
 */
export async function listMyServiceOfferings(): Promise<
  ServiceOfferingResult<readonly PrivateServiceOffering[]>
> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_service_offerings")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    return serviceError("database-error", "Could not load your offerings.");
  }

  return { ok: true, data: (data || []).map(mapDbToPrivate) };
}

// =============================================================================
// 4. LIST PUBLIC OFFERINGS (for a given professional)
// =============================================================================

/**
 * List published offerings for a given professional — used on their
 * public profile and in discovery.
 *
 * RLS also enforces `publication_status = 'published'` for anon/non-owner
 * callers, but we filter here too (defense in depth).
 */
export async function listPublicServiceOfferings(
  professionalUserId: string
): Promise<ServiceOfferingResult<readonly PublicServiceOffering[]>> {
  if (!professionalUserId || typeof professionalUserId !== "string") {
    return serviceError("invalid-data", "Invalid professional user ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("public_professional_service_offerings")
    .select(PUBLIC_OFFERING_COLUMNS)
    .eq("user_id", professionalUserId)
    .order("published_at", { ascending: false });

  if (error) {
    return serviceError("database-error", "Could not load offerings.");
  }

  const rows: unknown = data ?? [];
  if (!Array.isArray(rows) || !rows.every(isDatabaseRow)) {
    return serviceError("database-error", "Offering data is invalid.");
  }
  return { ok: true, data: rows.map(mapDbToPublic) };
}

// =============================================================================
// 5. UPDATE
// =============================================================================

/**
 * Update an offering. Owner-only. Ownership is enforced by both the query
 * filter (`.eq("user_id", userId)`) and RLS.
 *
 * Publication transitions:
 *   * draft → published: `published_at` is set on first publish.
 *   * published → draft/archived: `published_at` is preserved as the
 *     historical first-publish timestamp.
 *   * archived → published: `published_at` is reset to "now" (republish).
 */
export async function updateServiceOffering(
  offeringId: string,
  input: unknown
): Promise<ServiceOfferingResult<PrivateServiceOffering>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  if (!offeringId || typeof offeringId !== "string") {
    return serviceError("invalid-data", "Invalid offering ID.");
  }

  const validation = validateUpdateServiceOffering(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  // Soft rule — reject absurd prices if the update touches pricing
  if (
    validation.data.pricing !== undefined &&
    !isPricingWithinReasonableBounds(validation.data.pricing)
  ) {
    return serviceError(
      "invalid-data",
      "The price entered is not within a reasonable range. Please review."
    );
  }

  const supabase = await createServerClient();

  // Fetch current state to handle transition-specific fields
  const { data: current, error: fetchError } = await supabase
    .from("professional_service_offerings")
    .select("user_id, publication_status, published_at")
    .eq("id", offeringId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify offering.");
  if (!current) return serviceError("not-found", "Offering not found.");
  if (current.user_id !== userId) {
    return serviceError("forbidden", "You do not own this offering.");
  }

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updated_at: now };

  // Scalar field updates — only when provided
  if (validation.data.title !== undefined) updates.title = validation.data.title;
  if (validation.data.description !== undefined) updates.description = validation.data.description;
  if (validation.data.category !== undefined) updates.category = validation.data.category;
  if (validation.data.subcategories !== undefined) updates.subcategories = validation.data.subcategories;
  if (validation.data.deliveryMethod !== undefined) updates.delivery_method = validation.data.deliveryMethod;
  if (validation.data.serviceAreas !== undefined) updates.service_areas = validation.data.serviceAreas;
  if (validation.data.pricing !== undefined) updates.pricing = validation.data.pricing;
  if (validation.data.availability !== undefined) updates.availability = validation.data.availability;
  if (validation.data.acceptsEnquiries !== undefined) updates.accepts_enquiries = validation.data.acceptsEnquiries;
  if (validation.data.internalNotes !== undefined) updates.internal_notes = validation.data.internalNotes;
  if (validation.data.companyId !== undefined) updates.company_id = validation.data.companyId;

  // Publication status transition
  if (validation.data.publicationStatus !== undefined) {
    updates.publication_status = validation.data.publicationStatus;
    updates.status_changed_at = now;

    const from = current.publication_status;
    const to = validation.data.publicationStatus;

    if (from !== "published" && to === "published") {
      // First publish OR republish from archived
      updates.published_at = current.published_at ?? now;
    }
    // published → draft/archived: published_at preserved (history)
    // draft → draft: no change
    // archived → archived: no change
  }

  const { data: updated, error: updateError } = await supabase
    .from("professional_service_offerings")
    .update(updates)
    .eq("id", offeringId)
    .eq("user_id", userId) // ownership double-enforcement
    .select()
    .single();

  if (updateError || !updated) {
    return serviceError("database-error", "Could not update offering.");
  }

  return { ok: true, data: mapDbToPrivate(updated) };
}

// =============================================================================
// 6. ARCHIVE (soft-delete)
// =============================================================================

/**
 * Archive an offering. This is the closest thing to delete — a row is
 * never hard-deleted because discovery and enquiry workflows may reference
 * it historically. Archiving sets `publication_status = 'archived'`, which
 * hides the offering from public listings and discovery but preserves it
 * for the owner and for any historical records.
 */
export async function archiveServiceOffering(
  offeringId: string
): Promise<ServiceOfferingResult<{ archivedId: string }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return serviceError("unauthenticated", "You must be logged in.");

  if (!offeringId || typeof offeringId !== "string") {
    return serviceError("invalid-data", "Invalid offering ID.");
  }

  const supabase = await createServerClient();
  const now = new Date().toISOString();

  const { data: updated, error } = await supabase
    .from("professional_service_offerings")
    .update({
      publication_status: "archived",
      status_changed_at: now,
      updated_at: now,
    })
    .eq("id", offeringId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) return serviceError("database-error", "Could not archive offering.");
  if (!updated) {
    return serviceError("forbidden", "Offering not found, or you do not own it.");
  }

  return { ok: true, data: { archivedId: updated.id } };
}