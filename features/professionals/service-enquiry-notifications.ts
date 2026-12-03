// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiry Notifications
//
// Maps service enquiry lifecycle events to notifications dispatched through
// the BuildCore notification system.
//
// This file maps trusted service-enquiry lifecycle events onto the existing
// notification service contract. Recipient IDs must be derived by the
// server-side caller, never supplied directly by a client.
//
// EVENT → RECIPIENT MAPPING:
//   * enquiry.created    → professional (the recipient of the enquiry)
//   * enquiry.opened     → customer (professional viewed their enquiry)
//   * enquiry.responded  → customer (professional responded)
//   * enquiry.converted  → customer (enquiry promoted to quotation)
//   * enquiry.closed     → customer (professional closed the enquiry)
//   * enquiry.cancelled  → professional (customer cancelled)
//
// PRIVACY RULES:
//   1. Notifications NEVER include customer email, phone, or other
//      contact details. Only display names and offering titles, which
//      are already public in the professional's view.
//   2. Notification text is minimal; no enquiry description or contact
//      details are included.
//   3. Recipient IDs are derived server-side by the caller (File 205).
//      This module never accepts recipient IDs from a client request.
//
// CALLER CONTRACT:
//   This module is meant to be invoked by features/professionals/
//   service-enquiry-service.ts (File 205) after each successful
//   mutation. That wiring is a SEPARATE TASK — modifying File 205 is
//   out of scope for this file.
//
//   The exported functions are:
//     * notifyEnquiryCreated(...)
//     * notifyEnquiryOpened(...)
//     * notifyEnquiryResponded(...)
//     * notifyEnquiryConverted(...)
//     * notifyEnquiryClosed(...)
//     * notifyEnquiryCancelled(...)
// =============================================================================

import { sendNotification } from "@/features/notifications/service";

// =============================================================================
// INPUT SHAPE
// =============================================================================

/**
 * The minimal information required to compose an enquiry notification.
 *
 * Callers (File 205) construct this from data they already have:
 *   * `enquiryId` — the inserted or mutated enquiry's ID.
 *   * `offeringTitle` — denormalized from professional_service_offerings.
 *   * `customerDisplayName` — from the customer's profile join.
 *   * `professionalDisplayName` — from the professional's profile join.
 *
 * All fields are required. There is no optional variant because every
 * notification needs the same core context.
 */
export interface EnquiryNotificationContext {
  readonly enquiryId: string;
  readonly offeringTitle: string;
  readonly customerDisplayName: string;
  readonly professionalDisplayName: string;
}

/**
 * Result type for notification dispatch. Mirrors the notification service's
 * convention: never throws, always returns `{ ok }`.
 */
export interface EnquiryNotificationResult {
  readonly ok: boolean;
  readonly reason?: string;
}

// =============================================================================
// INTERNAL HELPERS
// =============================================================================

/**
 * Build the deep link to the enquiry detail view.
 *
 * The target route — `app/(dashboard)/enquiries/[enquiryId]/page.tsx` —
 * does not yet exist. The link is still constructed here so that when
 * the page is built, the notification's `payload.href` will resolve
 * correctly without touching this file.
 *
 * If a user clicks the link before the page exists, they will receive a
 * 404. This is honest — the notification accurately says "open this
 * enquiry" and the destination is honestly missing.
 */
function enquiryHref(
  enquiryId: string,
  role: "customer" | "professional"
): string {
  const section =
    role === "professional" ? "enquiries" : "customer-enquiries";
  return `/dashboard?enquiryId=${encodeURIComponent(enquiryId)}&enquiryRole=${role}#${section}`;
}

/**
 * Wrap a notification dispatch in a try/catch so a failure never
 * propagates into the enquiry mutation flow. If the notification fails,
 * the enquiry operation still succeeds — the user is told "we couldn't
 * notify, but your action completed" via the return value.
 */
async function safeSend(
  params: Parameters<typeof sendNotification>[0]
): Promise<EnquiryNotificationResult> {
  try {
    const result = await sendNotification(params);
    return result.ok
      ? { ok: true }
      : { ok: false, reason: result.reason ?? "delivery-failed" };
  } catch (err) {
    // Deliberately swallow — the notification is a side-effect, not the
    // primary operation. Log nothing sensitive.
    console.error("[enquiry-notifications] dispatch failed", {
      enquiryId: params.subjectId,
      eventType: params.eventType,
      error: err instanceof Error ? err.message : "unknown",
    });
    return { ok: false, reason: "exception" };
  }
}

// =============================================================================
// 1. ENQUIRY CREATED — notify the professional
// =============================================================================

/**
 * Dispatched after `createServiceEnquiry` (File 205) succeeds.
 *
 * The professional receives an in-app notification that a customer has
 * sent them a new enquiry about one of their offerings.
 *
 * Recipient: the professional (derived from offering.user_id by the caller).
 */
export async function notifyEnquiryCreated(
  context: EnquiryNotificationContext,
  recipientUserId: string
): Promise<EnquiryNotificationResult> {
  return safeSend({
    recipientUserId,
    category: "enquiry",
    eventType: "service_enquiry.created",
    subjectType: "service_enquiry",
    subjectId: context.enquiryId,
    title: `New enquiry about "${context.offeringTitle}"`,
    message: `${context.customerDisplayName} has sent you an enquiry.`,
    href: enquiryHref(context.enquiryId, "professional"),
    channels: ["in-app"],
  });
}

// =============================================================================
// 2. ENQUIRY OPENED — notify the customer
// =============================================================================

/**
 * Dispatched after `performProfessionalEnquiryAction({ action: "open" })`
 * (File 205) succeeds.
 *
 * The customer learns their enquiry has been viewed.
 *
 * Recipient: the customer (derived from enquiry.customer_user_id by the caller).
 */
export async function notifyEnquiryOpened(
  context: EnquiryNotificationContext,
  recipientUserId: string
): Promise<EnquiryNotificationResult> {
  return safeSend({
    recipientUserId,
    category: "enquiry",
    eventType: "service_enquiry.opened",
    subjectType: "service_enquiry",
    subjectId: context.enquiryId,
    title: "Your enquiry has been viewed",
    message: `${context.professionalDisplayName} has opened your enquiry about "${context.offeringTitle}".`,
    href: enquiryHref(context.enquiryId, "customer"),
    channels: ["in-app"],
  });
}

// =============================================================================
// 3. ENQUIRY RESPONDED — notify the customer
// =============================================================================

/**
 * Dispatched after `performProfessionalEnquiryAction({ action: "respond" })`
 * (File 205) succeeds.
 *
 * The customer learns they have a response awaiting them.
 *
 * Recipient: the customer.
 */
export async function notifyEnquiryResponded(
  context: EnquiryNotificationContext,
  recipientUserId: string
): Promise<EnquiryNotificationResult> {
  return safeSend({
    recipientUserId,
    category: "enquiry",
    eventType: "service_enquiry.responded",
    subjectType: "service_enquiry",
    subjectId: context.enquiryId,
    title: "You have a response to your enquiry",
    message: `${context.professionalDisplayName} responded to your enquiry about "${context.offeringTitle}".`,
    href: enquiryHref(context.enquiryId, "customer"),
    channels: ["in-app"],
  });
}

// =============================================================================
// 4. ENQUIRY CONVERTED — notify the customer
// =============================================================================

/**
 * Dispatched after `performProfessionalEnquiryAction({ action: "convert" })`
 * (File 205) succeeds.
 *
 * The customer learns their enquiry has been promoted to a quotation
 * request. NOTE: The quotation workflow does not yet exist — this
 * notification honestly signals "promoted" without claiming a quote
 * has been issued.
 *
 * Recipient: the customer.
 */
export async function notifyEnquiryConverted(
  context: EnquiryNotificationContext,
  recipientUserId: string
): Promise<EnquiryNotificationResult> {
  return safeSend({
    recipientUserId,
    category: "enquiry",
    eventType: "service_enquiry.converted",
    subjectType: "service_enquiry",
    subjectId: context.enquiryId,
    title: "Your enquiry has been promoted to a quotation request",
    message: `${context.professionalDisplayName} is preparing a formal quotation for "${context.offeringTitle}".`,
    href: enquiryHref(context.enquiryId, "customer"),
    channels: ["in-app"],
  });
}

// =============================================================================
// 5. ENQUIRY CLOSED — notify the customer
// =============================================================================

/**
 * Dispatched after `performProfessionalEnquiryAction({ action: "close" })`
 * (File 205) succeeds.
 *
 * The customer learns their enquiry has been closed. No further action
 * is available.
 *
 * Recipient: the customer.
 */
export async function notifyEnquiryClosed(
  context: EnquiryNotificationContext,
  recipientUserId: string
): Promise<EnquiryNotificationResult> {
  return safeSend({
    recipientUserId,
    category: "enquiry",
    eventType: "service_enquiry.closed",
    subjectType: "service_enquiry",
    subjectId: context.enquiryId,
    title: "Your enquiry has been closed",
    message: `${context.professionalDisplayName} closed your enquiry about "${context.offeringTitle}".`,
    href: enquiryHref(context.enquiryId, "customer"),
    channels: ["in-app"],
  });
}

// =============================================================================
// 6. ENQUIRY CANCELLED — notify the professional
// =============================================================================

/**
 * Dispatched after `cancelServiceEnquiry` (File 205) succeeds.
 *
 * The professional learns the customer withdrew their enquiry.
 *
 * Recipient: the professional.
 */
export async function notifyEnquiryCancelled(
  context: EnquiryNotificationContext,
  recipientUserId: string
): Promise<EnquiryNotificationResult> {
  return safeSend({
    recipientUserId,
    category: "enquiry",
    eventType: "service_enquiry.cancelled",
    subjectType: "service_enquiry",
    subjectId: context.enquiryId,
    title: "An enquiry was cancelled",
    message: `${context.customerDisplayName} cancelled their enquiry about "${context.offeringTitle}".`,
    href: enquiryHref(context.enquiryId, "professional"),
    channels: ["in-app"],
  });
}