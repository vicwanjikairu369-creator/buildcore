// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiry Types
//
// The domain model for customer enquiries about professional services.
// An enquiry is a *request for consideration* — not a contract, not a
// booking, not a payment. It is the entry point to a conversation between a
// customer and a professional about a service offering.
//
// RELATIONSHIP TO OTHER FILES:
//   * features/professionals/service-offering-types.ts — the offering
//     being enquired about.
//   * features/professionals/types.ts — professional identity.
//   * (future) features/messaging/types.ts — the conversation thread.
//
// PRIVACY RULES:
//   1. Enquiries are NEVER public. Only the customer, the professional, and
//      (for dispute resolution) an admin can read an enquiry.
//   2. Customer contact info is NOT stored on the enquiry — it is resolved
//      via the messaging thread, where the customer consents to sharing.
//   3. The professional's private notes and internal admin fields are
//      separate types, never bundled into customer views.
//   4. An enquiry has NO payment fields and NO booking fields — those live
//      on separate quotation and order systems.
//
// LIFECYCLE INTEGRITY:
//   Enquiries move through a defined set of states. Transitions are
//   constrained by `isLegalEnquiryTransition()` — a customer cannot
//   "convert to quotation", a professional cannot "cancel" on the
//   customer's behalf, etc.
// =============================================================================

import type { ServiceArea } from "./types";

// =============================================================================
// 1. LIFECYCLE STATUS
// =============================================================================

/**
 * The lifecycle of an enquiry.
 *
 *   new             → Customer submitted it. Professional has not opened it.
 *   open            → Professional has viewed it. Awaiting a response.
 *   responded       → Professional has replied. Awaiting the customer.
 *   converted       → Enquiry has become a formal quotation request
 *                     (this is a link to the quotation system; the
 *                     enquiry itself becomes read-only history).
 *   closed          → Either party ended the conversation. No further
 *                     action is expected.
 *   cancelled       → Customer withdrew the enquiry before it reached
 *                     "responded" — the professional cannot cancel on the
 *                     customer's behalf.
 *
 * "converted" does NOT mean a quotation was issued or accepted. It means
 * the enquiry was promoted to the quotation workflow. The quotation
 * workflow is a separate system (not yet built).
 */
export type EnquiryStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "quotation_requested"
  | "quotation_sent"
  | "accepted"
  | "in_progress"
  | "completed"
  | "rejected"
  | "cancelled"
  | "closed"
  | "open"
  | "responded"
  | "converted";

// =============================================================================
// 2. CORE RECORD
// =============================================================================

/**
 * The core enquiry record — the persistence shape.
 *
 * This type is INTERNAL. It is never returned to clients directly; the
 * customer and professional views below are the client-facing shapes.
 *
 * Access control is enforced by RLS: only the customer, the professional,
 * or an admin can read a row.
 */
export interface ServiceEnquiryRecord {
  readonly id: string;

  // --- Associations ---
  /** The service offering this enquiry is about. */
  readonly offeringId: string;
  /** Denormalised for filtering without a join. Immutable after creation. */
  readonly professionalUserId: string;
  /** The customer who submitted it. Immutable after creation. */
  readonly customerUserId: string;

  // --- Content ---
  readonly subject: string;
  readonly description: string;
  /** Optional project location (coarse — country + optional region). */
  readonly projectLocation?: ServiceArea;
  /** Optional preferred contact method. */
  readonly preferredContact?: "in-app" | "email" | "phone";
  /** Optional additional project details (structured free text). */
  readonly projectDetails?: string;

  // --- Lifecycle ---
  readonly status: EnquiryStatus;
  /** When the professional first opened the enquiry (status → open). */
  readonly openedAt?: string;
  /** When the professional first responded (status → responded). */
  readonly respondedAt?: string;
  /** When the enquiry was closed or converted. */
  readonly closedAt?: string;

  // --- Metadata ---
  readonly createdAt: string;
  readonly updatedAt: string;

  // --- Internal (admin-only) ---
  /**
   * Optional internal notes from BuildCore support. Visible only to admins.
   * Never surfaced to the customer or professional via normal APIs.
   */
  readonly internalNotes?: string;
}

// =============================================================================
// 3. INPUT TYPES
// =============================================================================

/**
 * What a customer submits when creating an enquiry.
 *
 * NOTE: `customerUserId` is derived from the session — never accepted from
 * the client. `professionalUserId` is resolved from the offering the
 * enquiry references (the offering's owner). `status` starts at "new".
 */
export interface CreateServiceEnquiryInput {
  /** The offering being enquired about. */
  readonly offeringId: string;
  /** Short subject line. */
  readonly subject: string;
  /** The customer's description of their needs. */
  readonly description: string;
  /** Optional coarse project location. */
  readonly projectLocation?: ServiceArea;
  /** Optional preferred contact method. */
  readonly preferredContact?: "in-app" | "email" | "phone";
  /** Optional additional project details. */
  readonly projectDetails?: string;
}

/**
 * What a customer can update after creation — only while the enquiry is
 * still in `new` or `open` state (not once the professional has responded).
 *
 * All fields optional. The customer cannot change the offering, the
 * professional, or the lifecycle status — those are managed via
 * dedicated actions (cancel, close).
 */
export interface UpdateServiceEnquiryInput {
  readonly subject?: string;
  readonly description?: string;
  readonly projectLocation?: ServiceArea;
  readonly preferredContact?: "in-app" | "email" | "phone";
  readonly projectDetails?: string;
}

/**
 * What a professional submits when responding, closing, or converting.
 * Note: actual message content is managed by the messaging system —
 * this only records the state transition on the enquiry itself.
 */
export interface EnquiryActionInput {
  readonly enquiryId: string;
  readonly action: "open" | "respond" | "convert" | "close";
}

export type ServiceEnquiryNoteType = "professional" | "internal";

export interface ServiceEnquiryNote {
  readonly id: string;
  readonly enquiryId: string;
  readonly noteType: ServiceEnquiryNoteType;
  readonly authorUserId: string;
  readonly content: string;
  readonly createdAt: string;
}

export interface CreateServiceEnquiryNoteInput {
  readonly enquiryId: string;
  readonly noteType: ServiceEnquiryNoteType;
  readonly content: string;
}

/**
 * What a customer submits when cancelling.
 */
export interface CustomerCancelEnquiryInput {
  readonly enquiryId: string;
  /** Optional reason, kept private between customer and BuildCore support. */
  readonly reason?: string;
}

// =============================================================================
// 4. CLIENT-FACING VIEWS
// =============================================================================

/**
 * The customer's view of their own enquiry. Includes everything they
 * submitted plus the current lifecycle state.
 *
 * Does NOT include the professional's internal notes.
 */
export interface EnquiryCustomerView {
  readonly id: string;
  readonly offeringId: string;
  /** Offering title denormalised for display without a second fetch. */
  readonly offeringTitle: string;
  readonly professionalUserId: string;
  /** Professional display name denormalised for display. */
  readonly professionalDisplayName: string;

  readonly subject: string;
  readonly description: string;
  readonly projectLocation?: ServiceArea;
  readonly preferredContact?: "in-app" | "email" | "phone";
  readonly projectDetails?: string;

  readonly status: EnquiryStatus;
  readonly openedAt?: string;
  readonly respondedAt?: string;
  readonly closedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * The professional's view of an enquiry. Adds the customer's display name
 * (resolved via a join on the base profile) but NOT their email/phone —
 * those are only shared through the messaging thread, where the customer
 * consents by messaging.
 *
 * Professional-specific extras: a private internal note area distinct from
 * the admin notes.
 */
export interface EnquiryProfessionalView {
  readonly id: string;
  readonly offeringId: string;
  readonly offeringTitle: string;
  readonly customerUserId: string;
  readonly customerDisplayName: string;
  /** ISO country code for quick filtering. */
  readonly customerCountry?: string;

  readonly subject: string;
  readonly description: string;
  readonly projectLocation?: ServiceArea;
  readonly preferredContact?: "in-app" | "email" | "phone";
  readonly projectDetails?: string;

  readonly status: EnquiryStatus;
  readonly openedAt?: string;
  readonly respondedAt?: string;
  readonly closedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;

  /**
   * Professional's private working note about this enquiry. Never visible
   * to the customer or admin beyond normal admin access.
   */
  readonly professionalNotes?: string;
}

// =============================================================================
// 5. LIST FILTERS & PAGINATION
// =============================================================================

/**
 * Enquiry filters used on both the customer dashboard ("my enquiries") and
 * the professional dashboard ("enquiries about my services").
 */
export interface EnquiryFilters {
  readonly statuses?: readonly EnquiryStatus[];
  readonly offeringId?: string;
  /** ISO date — only enquiries created on or after this date. */
  readonly createdAfter?: string;
  /** ISO date — only enquiries created on or before this date. */
  readonly createdBefore?: string;
}

/**
 * Cursor-based pagination (aligns with the discovery system's approach).
 * Page-based pagination is deliberately not offered for enquiries — the
 * dashboards show recent items first and support "load more".
 */
export interface EnquiryPagination {
  readonly cursor?: string | null;
  readonly limit: number;
}

export interface EnquiryListQuery {
  readonly filters: EnquiryFilters;
  readonly pagination: EnquiryPagination;
}

// =============================================================================
// 6. RESULTS (typed envelope)
// =============================================================================

export interface EnquiryListMeta {
  readonly totalCount?: number;
  readonly hasMore: boolean;
  readonly nextCursor?: string | null;
}

export interface EnquiryListResult<T> {
  readonly items: readonly T[];
  readonly meta: EnquiryListMeta;
}

// =============================================================================
// 7. LIFECYCLE TRANSITION RULES
// =============================================================================

/**
 * True if a customer can transition an enquiry from `current` to `next`.
 *
 *   * Customer can cancel a `new` or `open` enquiry.
 *   * Customer can close a `responded` enquiry (conversation resolved).
 *   * Customer cannot reopen a closed or cancelled enquiry.
 *   * Customer cannot open/respond/convert — those are professional actions.
 */
export function isLegalCustomerTransition(
  current: EnquiryStatus,
  next: EnquiryStatus
): boolean {
  if (current === "new" && (next === "cancelled" || next === "closed")) return true;
  if (current === "open" && (next === "cancelled" || next === "closed")) return true;
  if (current === "responded" && next === "closed") return true;
  return false;
}

/**
 * True if a professional can transition an enquiry from `current` to `next`.
 *
 *   * Professional can `open` a `new` enquiry.
 *   * Professional can `respond` to a `new` or `open` enquiry.
 *   * Professional can `convert` a `responded` enquiry.
 *   * Professional can `close` any non-terminal enquiry.
 *   * Professional CANNOT `cancel` — cancellation is a customer-only action.
 */
export function isLegalProfessionalTransition(
  current: EnquiryStatus,
  next: EnquiryStatus
): boolean {
  if (next === "cancelled") return false; // customer-only
  if (current === "new" && (next === "open" || next === "responded" || next === "closed")) return true;
  if (current === "open" && (next === "responded" || next === "closed")) return true;
  if (current === "responded" && (next === "converted" || next === "closed")) return true;
  if (current === "new" && ["contacted","qualified","rejected"].includes(next)) return true;
  if (current === "contacted" && ["qualified","quotation_requested","rejected"].includes(next)) return true;
  if (current === "qualified" && ["quotation_requested","rejected"].includes(next)) return true;
  if (current === "quotation_requested" && ["quotation_sent","rejected"].includes(next)) return true;
  if (current === "quotation_sent" && ["accepted","rejected"].includes(next)) return true;
  if (current === "accepted" && ["in_progress","rejected"].includes(next)) return true;
  if (current === "in_progress" && ["completed","rejected"].includes(next)) return true;
  return false;
}

/** A terminal state means no further transitions are possible. */
export function isTerminalStatus(status: EnquiryStatus): boolean {
  return (
    status === "converted" ||
    status === "closed" ||
    status === "cancelled" ||
    status === "completed" ||
    status === "rejected"
  );
}

// =============================================================================
// 8. HELPERS
// =============================================================================

/** True if the enquiry is active (i.e., not in a terminal state). */
export function isActiveEnquiry(status: EnquiryStatus): boolean {
  return !isTerminalStatus(status);
}

/** True if the enquiry is still actionable by the customer (can still be edited/cancelled). */
export function isCustomerEditable(status: EnquiryStatus): boolean {
  return status === "new" || status === "open";
}