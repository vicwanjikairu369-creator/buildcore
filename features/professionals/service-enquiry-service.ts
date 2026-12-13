// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiry Service
//
// The domain service layer for customer enquiries about professional
// services. This file connects:
//   * File 203's types
//   * File 204's validation
//   * The Supabase server client
//
// SECURITY MODEL:
//   1. Customer identity comes from `supabase.auth.getUser()` — never from
//      the client.
//   2. Professional identity is DERIVED from the service offering's
//      `user_id`, not from client input. This prevents an attacker from
//      creating an enquiry directed at a professional they don't own.
//   3. RLS enforces access; the service re-enforces via `.eq()` filters.
//   4. Status transitions are validated via File 204's transition validators
//      (which use File 203's guard functions).
//   5. Customer contact details (email/phone) are NEVER returned by this
//      service — they are resolved via the messaging thread.
//
// DATABASE STATUS:
//   The service-enquiry and service-offering schemas are defined by
//   migrations 0006 and 0007. The database must have both migrations applied.
//
// EXPECTED SCHEMA:
//   service_enquiries:
//     id UUID PK, offering_id UUID FK, customer_user_id UUID FK,
//     professional_user_id UUID FK, subject TEXT, description TEXT,
//     project_location JSONB NULL, preferred_contact TEXT NULL,
//     project_details TEXT NULL, status TEXT NOT NULL,
//     opened_at TIMESTAMPTZ NULL, responded_at TIMESTAMPTZ NULL,
//     closed_at TIMESTAMPTZ NULL, offering_title TEXT,
//     professional_display_name TEXT,
//     created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import { dbOptionalText, dbText, isDatabaseRow, type DatabaseRow } from "@/lib/supabase/row";
import {
  validateCreateServiceEnquiry,
  validateUpdateServiceEnquiry,
  validateEnquiryAction,
  validateCustomerCancelEnquiry,
  validateEnquiryListQuery,
  validateCustomerTransition,
  validateProfessionalTransition,
  validateCreateServiceEnquiryNote,
} from "./service-enquiry-validation";
import {
  isCustomerEditable,
  isTerminalStatus,
} from "./service-enquiry-types";
import type {
  EnquiryCustomerView,
  EnquiryProfessionalView,
  EnquiryStatus,
  EnquiryListResult,
  ServiceEnquiryNote,
  ServiceEnquiryNoteType,
} from "./service-enquiry-types";

// =============================================================================
// RESULT TYPES
// =============================================================================

export type ServiceEnquiryErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "illegal-transition"
  | "offering-unavailable"
  | "database-error";

export interface ServiceEnquiryServiceError {
  readonly ok: false;
  readonly code: ServiceEnquiryErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type ServiceEnquiryResult<T> =
  | { readonly ok: true; readonly data: T }
  | ServiceEnquiryServiceError;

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
  code: ServiceEnquiryErrorCode,
  message: string,
  issues?: readonly { path: string; message: string }[]
): ServiceEnquiryServiceError {
  return { ok: false, code, message, issues };
}

/**
 * Map an internal record + denormalized offering/professional info to
 * the customer's view. The customer sees everything they submitted plus
 * the current lifecycle state — no internal fields.
 */
function mapToCustomerView(row: DatabaseRow): EnquiryCustomerView {
  return {
    id: dbText(row, "id"),
    offeringId: dbText(row, "offering_id"),
    offeringTitle: dbText(row, "offering_title"),
    professionalUserId: dbText(row, "professional_user_id"),
    professionalDisplayName: dbText(row, "professional_display_name"),
    subject: dbText(row, "subject"),
    description: dbText(row, "description"),
    projectLocation: row.project_location as EnquiryCustomerView["projectLocation"],
    preferredContact: row.preferred_contact as EnquiryCustomerView["preferredContact"],
    projectDetails: dbOptionalText(row, "project_details"),
    status: row.status as EnquiryStatus,
    openedAt: dbOptionalText(row, "opened_at"),
    respondedAt: dbOptionalText(row, "responded_at"),
    closedAt: dbOptionalText(row, "closed_at"),
    createdAt: dbText(row, "created_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}

/**
 * Map to the professional's view. Includes the customer's display name
 * (not their email/phone), and the professional's private notes.
 */
function mapToProfessionalView(row: DatabaseRow): EnquiryProfessionalView {
  return {
    id: dbText(row, "id"),
    offeringId: dbText(row, "offering_id"),
    offeringTitle: dbText(row, "offering_title"),
    customerUserId: dbText(row, "customer_user_id"),
    customerDisplayName: dbText(row, "customer_display_name"),
    customerCountry: dbOptionalText(row, "customer_country"),
    subject: dbText(row, "subject"),
    description: dbText(row, "description"),
    projectLocation: row.project_location as EnquiryProfessionalView["projectLocation"],
    preferredContact: row.preferred_contact as EnquiryProfessionalView["preferredContact"],
    projectDetails: dbOptionalText(row, "project_details"),
    status: row.status as EnquiryStatus,
    openedAt: dbOptionalText(row, "opened_at"),
    respondedAt: dbOptionalText(row, "responded_at"),
    closedAt: dbOptionalText(row, "closed_at"),
    createdAt: dbText(row, "created_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}

// =============================================================================
// 1. CREATE
// =============================================================================

/**
 * Create an enquiry for a specific service offering.
 *
 * Flow:
 *   1. Authenticate (customer identity from session).
 *   2. Validate input (File 204).
 *   3. Verify the offering exists and is published.
 *   4. Derive `professionalUserId` from the offering's `user_id`.
 *   5. Insert the enquiry with status = "new".
 *
 * The client NEVER supplies `professionalUserId` or `status`.
 */
export async function createServiceEnquiry(
  input: unknown
): Promise<ServiceEnquiryResult<EnquiryCustomerView>> {
  // 1. Authenticate
  const customerUserId = await getAuthenticatedUserId();
  if (!customerUserId) {
    return serviceError("unauthenticated", "You must be logged in to send an enquiry.");
  }

  // 2. Validate
  const validation = validateCreateServiceEnquiry(input);
  if (!validation.ok) {
    return serviceError(
      "invalid-data",
      "Please correct the errors in your enquiry.",
      validation.issues
    );
  }

  const supabase = await createServerClient();

  // 3. Verify offering exists and is published
  const { data: offering, error: offerError } = await supabase
    .from("public_professional_service_offerings")
    .select("id, user_id, title, professional_display_name, accepts_enquiries, availability")
    .eq("id", validation.data.offeringId)
    .maybeSingle();

  if (offerError) {
    return serviceError("database-error", "Could not verify the service offering.");
  }
  if (!offering) {
    return serviceError("not-found", "The service offering no longer exists.");
  }
  if (
    !offering.accepts_enquiries ||
    offering.availability === "paused" ||
    offering.availability === "not-accepting"
  ) {
    return serviceError(
      "offering-unavailable",
      "This service offering is not currently accepting enquiries."
    );
  }

  // 4. Derive professional from offering — NEVER from client
  const professionalUserId = offering.user_id;

  // Self-enquiry prevention: a professional cannot enquire about their own offering
  if (professionalUserId === customerUserId) {
    return serviceError(
      "forbidden",
      "You cannot send an enquiry about your own service offering."
    );
  }

  // 5. Insert
  const now = new Date().toISOString();
  const recentDuplicateCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: duplicate } = await supabase
    .from("service_enquiries")
    .select("id")
    .eq("customer_user_id", customerUserId)
    .eq("offering_id", validation.data.offeringId)
    .eq("subject", validation.data.subject)
    .eq("description", validation.data.description)
    .gte("created_at", recentDuplicateCutoff)
    .in("status", ["new","contacted","qualified","quotation_requested","quotation_sent","accepted","in_progress","open","responded","converted"])
    .limit(1)
    .maybeSingle();
  if (duplicate) {
    return serviceError(
      "invalid-data",
      "A matching enquiry was submitted recently. Reuse the existing enquiry instead of creating a duplicate."
    );
  }
  const { data: inserted, error: insertError } = await supabase
    .from("service_enquiries")
    .insert({
      offering_id: validation.data.offeringId,
      customer_user_id: customerUserId,
      professional_user_id: professionalUserId,
      subject: validation.data.subject,
      description: validation.data.description,
      project_location: validation.data.projectLocation,
      preferred_contact: validation.data.preferredContact,
      project_details: validation.data.projectDetails,
      status: "new",
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return serviceError("database-error", "Could not create enquiry. Please try again.");
  }

  // Compose customer view (the professional fields come from the offering we
  // fetched above — no second fetch needed)
  return {
    ok: true,
    data: mapToCustomerView({
      ...inserted,
      offering_title: offering.title,
      professional_display_name: offering.professional_display_name,
    }),
  };
}

// =============================================================================
// 2. GET ONE ENQUIRY
// =============================================================================

/**
 * Retrieve a single enquiry by ID.
 *
 * Access model (enforced by RLS + service):
 *   * Customer who created it → EnquiryCustomerView.
 *   * Professional it was sent to → EnquiryProfessionalView.
 *   * Anyone else → not-found (existence is not leaked).
 */
export async function getServiceEnquiry(
  enquiryId: string
): Promise<ServiceEnquiryResult<EnquiryCustomerView | EnquiryProfessionalView>> {
  if (!enquiryId || typeof enquiryId !== "string") {
    return serviceError("invalid-data", "Invalid enquiry ID.");
  }

  const callerId = await getAuthenticatedUserId();
  if (!callerId) {
    return serviceError("unauthenticated", "You must be logged in to view an enquiry.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("service_enquiries")
    .select("*")
    .eq("id", enquiryId)
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not load enquiry.");
  }
  if (!data) {
    return serviceError("not-found", "Enquiry not found.");
  }

  const row = data as DatabaseRow;

  if (data.customer_user_id === callerId) {
    return {
      ok: true,
      data: mapToCustomerView(row),
    };
  }

  if (data.professional_user_id === callerId) {
    const { data: customer, error: customerError } = await supabase
      .from("service_enquiry_professional_customer_details")
      .select("display_name, country")
      .eq("enquiry_id", enquiryId)
      .maybeSingle();
    if (customerError) {
      return serviceError("database-error", "Could not load enquiry customer details.");
    }

    return {
      ok: true,
      data: mapToProfessionalView({
        ...row,
        customer_display_name:
          customer && isDatabaseRow(customer)
            ? dbText(customer, "display_name")
            : "Customer",
        customer_country:
          customer && isDatabaseRow(customer)
            ? dbOptionalText(customer, "country")
            : undefined,
      }),
    };
  }

  // Not a participant — do not leak existence
  return serviceError("not-found", "Enquiry not found.");
}

// =============================================================================
// 3. LIST MY ENQUIRIES (as customer)
// =============================================================================

/**
 * List enquiries the authenticated user submitted as a customer.
 */
export async function listMyEnquiriesAsCustomer(
  query: unknown
): Promise<ServiceEnquiryResult<EnquiryListResult<EnquiryCustomerView>>> {
  const callerId = await getAuthenticatedUserId();
  if (!callerId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const validation = validateEnquiryListQuery(query);
  if (!validation.ok) {
    return serviceError("invalid-data", "Invalid query.", validation.issues);
  }

  const supabase = await createServerClient();
  let q = supabase
    .from("service_enquiries")
    .select("*", { count: "exact" })
    .eq("customer_user_id", callerId)
    .order("created_at", { ascending: false })
    .limit(validation.data.pagination.limit);

  // Optional filters
  if (validation.data.filters.statuses?.length) {
    q = q.in("status", validation.data.filters.statuses);
  }
  if (validation.data.filters.offeringId) {
    q = q.eq("offering_id", validation.data.filters.offeringId);
  }
  if (validation.data.filters.createdAfter) {
    q = q.gte("created_at", validation.data.filters.createdAfter);
  }
  if (validation.data.filters.createdBefore) {
    q = q.lte("created_at", validation.data.filters.createdBefore);
  }

  // Simple cursor: use `created_at` as the cursor (must be ISO string)
  if (validation.data.pagination.cursor) {
    q = q.lt("created_at", validation.data.pagination.cursor);
  }

  const { data, error, count } = await q;
  if (error) {
    return serviceError("database-error", "Could not load enquiries.");
  }

  const rows = data ?? [];
  const items: EnquiryCustomerView[] = (rows as readonly DatabaseRow[]).map(mapToCustomerView);

  const hasMore = rows.length === validation.data.pagination.limit;
  const nextCursor = hasMore && rows.length > 0
    ? dbOptionalText(rows[rows.length - 1] as DatabaseRow, "created_at") ?? null
    : null;

  return {
    ok: true,
    data: {
      items,
      meta: {
        totalCount: count ?? undefined,
        hasMore,
        nextCursor,
      },
    },
  };
}

// =============================================================================
// 4. LIST ENQUIRIES I RECEIVED (as professional)
// =============================================================================

/**
 * List enquiries sent to the authenticated professional.
 */
export async function listMyEnquiriesAsProfessional(
  query: unknown
): Promise<ServiceEnquiryResult<EnquiryListResult<EnquiryProfessionalView>>> {
  const callerId = await getAuthenticatedUserId();
  if (!callerId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const validation = validateEnquiryListQuery(query);
  if (!validation.ok) {
    return serviceError("invalid-data", "Invalid query.", validation.issues);
  }

  const supabase = await createServerClient();
  let q = supabase
    .from("service_enquiries")
    .select("*", { count: "exact" })
    .eq("professional_user_id", callerId)
    .order("created_at", { ascending: false })
    .limit(validation.data.pagination.limit);

  if (validation.data.filters.statuses?.length) {
    q = q.in("status", validation.data.filters.statuses);
  }
  if (validation.data.filters.offeringId) {
    q = q.eq("offering_id", validation.data.filters.offeringId);
  }
  if (validation.data.filters.createdAfter) {
    q = q.gte("created_at", validation.data.filters.createdAfter);
  }
  if (validation.data.filters.createdBefore) {
    q = q.lte("created_at", validation.data.filters.createdBefore);
  }
  if (validation.data.pagination.cursor) {
    q = q.lt("created_at", validation.data.pagination.cursor);
  }

  const { data, error, count } = await q;
  if (error) {
    return serviceError("database-error", "Could not load enquiries.");
  }

  const rows = data ?? [];
  const rowIds = (rows as readonly DatabaseRow[]).map((row) => dbText(row, "id"));
  const detailsByEnquiry = new Map<string, DatabaseRow>();
  if (rowIds.length > 0) {
    const { data: customerDetails, error: detailsError } = await supabase
      .from("service_enquiry_professional_customer_details")
      .select("enquiry_id, display_name, country")
      .in("enquiry_id", rowIds);
    if (detailsError) {
      return serviceError("database-error", "Could not load enquiry customer details.");
    }
    for (const detail of customerDetails ?? []) {
      if (isDatabaseRow(detail)) {
        detailsByEnquiry.set(dbText(detail, "enquiry_id"), detail);
      }
    }
  }
  const items: EnquiryProfessionalView[] = (rows as readonly DatabaseRow[]).map((row) => {
    const customer = detailsByEnquiry.get(dbText(row, "id"));
    return mapToProfessionalView({
      ...row,
      customer_display_name: customer ? dbText(customer, "display_name") : "Customer",
      customer_country: customer ? dbOptionalText(customer, "country") : undefined,
    });
  });

  const hasMore = rows.length === validation.data.pagination.limit;
  const nextCursor = hasMore && rows.length > 0
    ? rows[rows.length - 1].created_at
    : null;

  return {
    ok: true,
    data: {
      items,
      meta: {
        totalCount: count ?? undefined,
        hasMore,
        nextCursor,
      },
    },
  };
}

// =============================================================================
// 5. UPDATE (customer edits)
// =============================================================================

/**
 * Customer updates their own enquiry. Allowed only while status is
 * `new` or `open` — once the professional has responded, the customer
 * cannot silently rewrite the enquiry.
 */
export async function updateServiceEnquiry(
  enquiryId: string,
  input: unknown
): Promise<ServiceEnquiryResult<EnquiryCustomerView>> {
  const callerId = await getAuthenticatedUserId();
  if (!callerId) return serviceError("unauthenticated", "You must be logged in.");

  if (!enquiryId || typeof enquiryId !== "string") {
    return serviceError("invalid-data", "Invalid enquiry ID.");
  }

  const validation = validateUpdateServiceEnquiry(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  const supabase = await createServerClient();

  // Load current state for ownership + transition check
  const { data: current, error: fetchError } = await supabase
    .from("service_enquiries")
    .select("customer_user_id, status")
    .eq("id", enquiryId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify enquiry.");
  if (!current) return serviceError("not-found", "Enquiry not found.");
  if (current.customer_user_id !== callerId) {
    return serviceError("forbidden", "You do not own this enquiry.");
  }
  if (!isCustomerEditable(current.status as EnquiryStatus)) {
    return serviceError(
      "illegal-transition",
      "This enquiry can no longer be edited because it has already been responded to."
    );
  }

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updated_at: now };
  if (validation.data.subject !== undefined) updates.subject = validation.data.subject;
  if (validation.data.description !== undefined) updates.description = validation.data.description;
  if (validation.data.projectLocation !== undefined) updates.project_location = validation.data.projectLocation;
  if (validation.data.preferredContact !== undefined) updates.preferred_contact = validation.data.preferredContact;
  if (validation.data.projectDetails !== undefined) updates.project_details = validation.data.projectDetails;

  const { data: updated, error: updateError } = await supabase
    .from("service_enquiries")
    .update(updates)
    .eq("id", enquiryId)
    .eq("customer_user_id", callerId) // ownership double-enforcement
    .select("*")
    .single();

  if (updateError || !updated) {
    return serviceError("database-error", "Could not update enquiry.");
  }

  return {
    ok: true,
    data: mapToCustomerView(updated as DatabaseRow),
  };
}

// =============================================================================
// 6. PROFESSIONAL ACTIONS (open / respond / convert / close)
// =============================================================================

/**
 * Professional transitions the enquiry state. Validates:
 *   1. Caller is the assigned professional.
 *   2. Transition is legal from the current status (File 204).
 *   3. Enquiry is not already in a terminal state.
 */
export async function performProfessionalEnquiryAction(
  input: unknown
): Promise<ServiceEnquiryResult<EnquiryProfessionalView>> {
  const callerId = await getAuthenticatedUserId();
  if (!callerId) return serviceError("unauthenticated", "You must be logged in.");

  const validation = validateEnquiryAction(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  const supabase = await createServerClient();

  // Load current enquiry
  const { data: current, error: fetchError } = await supabase
    .from("service_enquiries")
    .select("professional_user_id, status")
    .eq("id", validation.data.enquiryId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify enquiry.");
  if (!current) return serviceError("not-found", "Enquiry not found.");
  if (current.professional_user_id !== callerId) {
    return serviceError("forbidden", "You are not the professional assigned to this enquiry.");
  }

  const currentStatus = current.status as EnquiryStatus;
  if (isTerminalStatus(currentStatus)) {
    return serviceError(
      "illegal-transition",
      `Enquiry is already in a terminal state ("${currentStatus}").`
    );
  }

  const transition = validateProfessionalTransition(
    currentStatus,
    validation.data.action
  );
  if (!transition.ok) {
    return serviceError("illegal-transition", transition.message);
  }

  // Build the update payload with the appropriate timestamp
  const now = new Date().toISOString();
  const updates: Record<string, unknown> = {
    status: transition.nextStatus,
    updated_at: now,
  };

  if (validation.data.action === "open") updates.opened_at = now;
  if (validation.data.action === "respond") updates.responded_at = now;
  if (
    validation.data.action === "close" ||
    validation.data.action === "convert"
  ) {
    updates.closed_at = now;
  }

  const { data: updated, error: updateError } = await supabase
    .from("service_enquiries")
    .update(updates)
    .eq("id", validation.data.enquiryId)
    .eq("professional_user_id", callerId) // ownership double-enforcement
    .select("*")
    .single();

  if (updateError || !updated) {
    return serviceError("database-error", "Could not update enquiry status.");
  }

  const updatedRow = updated as DatabaseRow;
  const { data: customer, error: customerError } = await supabase
    .from("service_enquiry_professional_customer_details")
    .select("display_name, country")
    .eq("enquiry_id", dbText(updatedRow, "id"))
    .maybeSingle();
  if (customerError) {
    return serviceError("database-error", "Could not load enquiry customer details.");
  }

  return {
    ok: true,
    data: mapToProfessionalView({
      ...updated,
      customer_display_name:
        customer && isDatabaseRow(customer)
          ? dbText(customer, "display_name")
          : "Customer",
      customer_country:
        customer && isDatabaseRow(customer)
          ? dbOptionalText(customer, "country")
          : undefined,
    }),
  };
}

// =============================================================================
// 7. CUSTOMER CANCEL
// =============================================================================

/**
 * Customer cancels their own enquiry. Allowed only while status is
 * `new` or `open` — once the professional has responded, cancellation
 * becomes "close" instead (enforced by File 203's transition guard).
 */
export async function cancelServiceEnquiry(
  input: unknown
): Promise<ServiceEnquiryResult<{ enquiryId: string; newStatus: EnquiryStatus }>> {
  const callerId = await getAuthenticatedUserId();
  if (!callerId) return serviceError("unauthenticated", "You must be logged in.");

  const validation = validateCustomerCancelEnquiry(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  const supabase = await createServerClient();

  const { data: current, error: fetchError } = await supabase
    .from("service_enquiries")
    .select("customer_user_id, status")
    .eq("id", validation.data.enquiryId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify enquiry.");
  if (!current) return serviceError("not-found", "Enquiry not found.");
  if (current.customer_user_id !== callerId) {
    return serviceError("forbidden", "You do not own this enquiry.");
  }

  const transition = validateCustomerTransition(
    current.status as EnquiryStatus,
    "cancel"
  );
  if (!transition.ok) {
    return serviceError("illegal-transition", transition.message);
  }

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("service_enquiries")
    .update({
      status: transition.nextStatus,
      closed_at: now,
      updated_at: now,
    })
    .eq("id", validation.data.enquiryId)
    .eq("customer_user_id", callerId);

  if (updateError) {
    return serviceError("database-error", "Could not cancel enquiry.");
  }

  return {
    ok: true,
    data: {
      enquiryId: validation.data.enquiryId,
      newStatus: transition.nextStatus,
    },
  };
}

// =============================================================================
// 8. PRIVATE ENQUIRY NOTES
// =============================================================================

interface EnquiryNoteAccess {
  readonly professionalUserId: string;
  readonly isAdministrator: boolean;
}

async function getEnquiryNoteAccess(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  callerId: string,
  enquiryId: string
): Promise<ServiceEnquiryResult<EnquiryNoteAccess>> {
  const { data: enquiry, error } = await supabase
    .from("service_enquiries")
    .select("professional_user_id")
    .eq("id", enquiryId)
    .maybeSingle();

  if (error) return serviceError("database-error", "Could not verify enquiry access.");
  if (!enquiry) return serviceError("not-found", "Enquiry not found.");

  const { data: adminRole, error: roleError } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("user_id", callerId)
    .eq("role", "administrator")
    .maybeSingle();

  if (roleError) {
    return serviceError("database-error", "Could not verify administrative access.");
  }

  return {
    ok: true,
    data: {
      professionalUserId: enquiry.professional_user_id,
      isAdministrator: Boolean(adminRole),
    },
  };
}

function mapEnquiryNote(row: DatabaseRow): ServiceEnquiryNote {
  return {
    id: dbText(row, "id"),
    enquiryId: dbText(row, "enquiry_id"),
    noteType: dbText(row, "note_type") as ServiceEnquiryNoteType,
    authorUserId: dbText(row, "author_user_id"),
    content: dbText(row, "content"),
    createdAt: dbText(row, "created_at"),
  };
}

export async function listServiceEnquiryNotes(
  enquiryId: string
): Promise<ServiceEnquiryResult<readonly ServiceEnquiryNote[]>> {
  if (!enquiryId || typeof enquiryId !== "string") {
    return serviceError("invalid-data", "Invalid enquiry ID.");
  }

  const callerId = await getAuthenticatedUserId();
  if (!callerId) return serviceError("unauthenticated", "You must be logged in.");

  const supabase = await createServerClient();
  const access = await getEnquiryNoteAccess(supabase, callerId, enquiryId);
  if (!access.ok) return access;
  if (
    access.data.professionalUserId !== callerId &&
    !access.data.isAdministrator
  ) {
    return serviceError("forbidden", "You cannot access private enquiry notes.");
  }

  const { data, error } = await supabase
    .from("service_enquiry_notes")
    .select("id, enquiry_id, note_type, author_user_id, content, created_at")
    .eq("enquiry_id", enquiryId)
    .order("created_at", { ascending: true });

  if (error) return serviceError("database-error", "Could not load enquiry notes.");
  if (!data || !data.every(isDatabaseRow)) {
    return serviceError("database-error", "Enquiry notes returned invalid data.");
  }

  return { ok: true, data: data.map(mapEnquiryNote) };
}

export async function addServiceEnquiryNote(
  input: unknown
): Promise<ServiceEnquiryResult<ServiceEnquiryNote>> {
  const callerId = await getAuthenticatedUserId();
  if (!callerId) return serviceError("unauthenticated", "You must be logged in.");

  const validation = validateCreateServiceEnquiryNote(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the note.", validation.issues);
  }

  const supabase = await createServerClient();
  const access = await getEnquiryNoteAccess(
    supabase,
    callerId,
    validation.data.enquiryId
  );
  if (!access.ok) return access;

  const isAssignedProfessional =
    access.data.professionalUserId === callerId;
  if (
    validation.data.noteType === "internal"
      ? !access.data.isAdministrator
      : !isAssignedProfessional && !access.data.isAdministrator
  ) {
    return serviceError("forbidden", "You cannot add this type of enquiry note.");
  }

  const { data, error } = await supabase
    .from("service_enquiry_notes")
    .insert({
      enquiry_id: validation.data.enquiryId,
      note_type: validation.data.noteType,
      author_user_id: callerId,
      content: validation.data.content,
    })
    .select("id, enquiry_id, note_type, author_user_id, content, created_at")
    .single();

  if (error || !data || !isDatabaseRow(data)) {
    if (error) {
      console.error("[service-enquiries] add note failed", {
        errorCode: error.code,
        noteType: validation.data.noteType,
      });
    }
    return serviceError("database-error", "Could not save the enquiry note.");
  }

  return { ok: true, data: mapEnquiryNote(data) };
}