// =============================================================================
// BUILDCORE SOLUTIONS — Notification Service
//
// Server-side notification persistence and retrieval.
//
// The migration-backed columns are: id, user_id, category, title,
// description, href, related_entity_id, read_at, and created_at.
// Reads and updates use the authenticated user's Supabase session and RLS.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import type {
  NotificationCategory as SharedNotificationCategory,
  NotificationItem,
} from "@/components/communication/types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Delivery channel for a notification. Mirrors `components/communication/
 * types.ts` and the planned notification UI.
 */
export type NotificationChannel = "in-app" | "email" | "sms" | "whatsapp";

/**
 * Feature category. Matches the `enquiry` category already present in
 * `components/communication/types.ts`.
 */
export type NotificationCategory =
  | "enquiry"
  | "credential"
  | "portfolio"
  | "offering"
  | "system";

/**
 * Specific event type. `service_enquiry.*` values match the events
 * dispatched by `features/professionals/service-enquiry-notifications.ts`
 * (File 217).
 *
 * NOTE: This type is re-exported here because `features/notifications/
 * types.ts` does not exist yet. When it is created, move this definition
 * there and replace this re-export with a normal import — the mapper in
 * File 217 will continue to work unchanged.
 */
export type NotificationEventType =
  | "service_enquiry.created"
  | "service_enquiry.opened"
  | "service_enquiry.responded"
  | "service_enquiry.converted"
  | "service_enquiry.closed"
  | "service_enquiry.cancelled"
  | "quotation.created"
  | "quotation.accepted"
  | "booking.confirmed"
  | "order.created"
  | "payment.verified"
  | "project.created"
  | "task.completed"
  | "document.uploaded"
  | "verification.approved"
  // Future categories will be added here as features land:
  // | "credential.review.verified" | "credential.review.rejected"
  // | "portfolio.entry.created" | ...
  ;

/** The result shape retained for sendNotification callers. */
export interface NotificationRecord {
  readonly id: string;
  readonly recipientUserId: string;
  readonly category: NotificationCategory;
  readonly eventType: NotificationEventType;
  readonly subjectType: string;
  readonly subjectId: string;
  readonly title: string;
  readonly message: string;
  readonly href?: string;
  readonly payload: Record<string, unknown>;
  readonly channel: NotificationChannel;
  readonly readAt?: string;
  readonly createdAt: string;
}

/**
 * The input to `sendNotification()`. Matches what File 217's mapper
 * already passes.
 *
 * `channels` defaults to `["in-app"]` — the mapper only ever sends
 * `["in-app"]`, so additional channels will need to be added when
 * email/SMS providers exist.
 */
export interface NotificationInput {
  readonly recipientUserId: string;
  readonly category?: NotificationCategory;
  readonly eventType: NotificationEventType;
  readonly subjectType: string;
  readonly subjectId: string;
  readonly title: string;
  readonly message: string;
  readonly href?: string;
  readonly payload?: Record<string, unknown>;
  readonly channels?: readonly NotificationChannel[];
}

/**
 * Result type. Never throws — always returns `{ ok }`.
 */
export type NotificationResult =
  | { readonly ok: true; readonly notification: NotificationRecord }
  | { readonly ok: false; readonly reason: string };

export interface NotificationListQuery {
  readonly limit?: number;
  readonly offset?: number;
}

export type NotificationListResult =
  | {
      readonly ok: true;
      readonly notifications: NotificationItem[];
      readonly totalCount: number;
      readonly unreadCount: number;
    }
  | { readonly ok: false; readonly reason: string };

export type NotificationReadResult =
  | { readonly ok: true; readonly notification: NotificationItem }
  | { readonly ok: false; readonly reason: string };

export type NotificationBulkReadResult =
  | { readonly ok: true; readonly updatedCount: number }
  | { readonly ok: false; readonly reason: string };

// =============================================================================
// HELPERS
// =============================================================================

const UI_NOTIFICATION_CATEGORIES: readonly SharedNotificationCategory[] = [
  "message",
  "project",
  "quotation",
  "enquiry",
  "supplier",
  "property",
  "academy",
  "account",
  "announcement",
  "admin",
];

const NOTIFICATION_COLUMNS =
  "id, category, title, description, href, related_entity_id, read_at, created_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function isSharedNotificationCategory(
  value: string
): value is SharedNotificationCategory {
  return UI_NOTIFICATION_CATEGORIES.includes(value as SharedNotificationCategory);
}

function safeInternalHref(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return undefined;
  }
  return value;
}

function mapDbToItem(row: Record<string, unknown>): NotificationItem | null {
  if (
    typeof row.id !== "string" ||
    typeof row.title !== "string" ||
    typeof row.category !== "string" ||
    !isSharedNotificationCategory(row.category) ||
    typeof row.created_at !== "string" ||
    (row.description !== null && typeof row.description !== "string") ||
    (row.href !== null && typeof row.href !== "string") ||
    (row.related_entity_id !== null &&
      typeof row.related_entity_id !== "string") ||
    (row.read_at !== null && typeof row.read_at !== "string")
  ) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    message: row.description ?? undefined,
    category: row.category,
    createdAt: row.created_at,
    read: row.read_at !== null,
    href: safeInternalHref(row.href),
    relatedEntityId: row.related_entity_id ?? undefined,
  };
}

async function getAuthenticatedClient(): Promise<
  | {
      readonly ok: true;
      readonly supabase: Awaited<ReturnType<typeof createServerClient>>;
      readonly userId: string;
    }
  | { readonly ok: false; readonly reason: "unauthenticated" | "auth-error" }
> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error && error.status !== 400 && error.status !== 401) {
    return { ok: false, reason: "auth-error" };
  }
  if (!data.user) {
    return { ok: false, reason: "unauthenticated" };
  }

  return { ok: true, supabase, userId: data.user.id };
}

/**
 * Derive `category` from `eventType` if the caller didn't provide one.
 * The prefix before the first "." is the category by convention.
 *   "service_enquiry.created" → "enquiry"
 *   "credential.review.verified" → "credential"
 * Unknown prefixes fall back to "system".
 */
function deriveCategory(eventType: NotificationEventType): NotificationCategory {
  if (eventType.startsWith("service_enquiry.")) return "enquiry";
  if (eventType.startsWith("quotation.")) return "system";
  if (eventType.startsWith("booking.") || eventType.startsWith("order.")) return "system";
  if (eventType.startsWith("payment.") || eventType.startsWith("project.") || eventType.startsWith("task.") || eventType.startsWith("document.")) return "system";
  if (eventType.startsWith("credential.")) return "credential";
  if (eventType.startsWith("portfolio.")) return "portfolio";
  if (eventType.startsWith("offering.")) return "offering";
  return "system";
}

// =============================================================================
// 1. sendNotification
// =============================================================================
// The only function currently called (by File 217's mapper).

/**
 * Persist a notification for a recipient.
 *
 * The migration has no event_type, subject_type, payload, or channel
 * columns. Those remain in the input/result contract but are not persisted.
 * `subjectId` is represented by `related_entity_id`; message is stored in
 * `description`. The migration intentionally has no client insert policy,
 * so RLS can reject this write unless the caller has an authorized path.
 *
 * FAILURE BEHAVIOUR:
 *   * Missing `notifications` table → `{ ok: false, reason: "database-error" }`
 *   * Insert rejected by RLS → same
 *   * Any DB error → same
 *
 *   The caller (File 217's `safeSend`) treats a non-ok result as a
 *   non-fatal failure — the enquiry mutation still commits. This is
 *   the intended behaviour: notifications are a side-effect, not the
 *   primary operation.
 */
export async function sendNotification(
  input: NotificationInput
): Promise<NotificationResult> {
  // --- Basic input guards (defensive; the caller should already validate) ---
  if (!input || typeof input !== "object") {
    return { ok: false, reason: "invalid-input" };
  }
  if (!input.recipientUserId || typeof input.recipientUserId !== "string") {
    return { ok: false, reason: "missing-recipient" };
  }
  if (!isUuid(input.recipientUserId) || !isUuid(input.subjectId)) {
    return { ok: false, reason: "invalid-input" };
  }
  if (!input.eventType) {
    return { ok: false, reason: "missing-event-type" };
  }
  if (!input.title || typeof input.title !== "string") {
    return { ok: false, reason: "missing-title" };
  }

  const channels: readonly NotificationChannel[] =
    input.channels && input.channels.length > 0 ? input.channels : ["in-app"];

  const category: NotificationCategory =
    input.category ?? deriveCategory(input.eventType);

  // --- For now, only persist the in-app row ---
  // Future task: if channels includes "email" / "sms" / "whatsapp", call
  // the appropriate provider here. Today, none exist.
  if (!channels.includes("in-app")) {
    // Caller asked for a channel that isn't supported yet.
    // Rather than silently drop the notification, fail loudly.
    return { ok: false, reason: "unsupported-channel" };
  }

  try {
    const supabase = await createServerClient();

    const { data: inserted, error: insertError } = await supabase
      .from("notifications")
      .insert({
        user_id: input.recipientUserId,
        category,
        title: input.title,
        description: input.message,
        href: input.href ?? null,
        related_entity_id: input.subjectId,
      })
      .select(NOTIFICATION_COLUMNS)
      .single();

    if (insertError) {
      // Could be: table doesn't exist yet, RLS rejection, constraint violation.
      // We cannot distinguish without inspecting `insertError` internals —
      // and even if we could, we must not leak DB details to callers.
      // Log a safe message for server diagnostics only.
      console.error("[notifications] sendNotification failed", {
        eventType: input.eventType,
        subjectId: input.subjectId,
        // NOTE: never log input.title/message/payload — they may contain
        // customer data.
        errorCode: insertError.code,
      });
      return { ok: false, reason: "database-error" };
    }

    if (!inserted) {
      return { ok: false, reason: "database-error" };
    }

    if (
      typeof inserted.id !== "string" ||
      typeof inserted.created_at !== "string"
    ) {
      return { ok: false, reason: "invalid-database-record" };
    }
    return {
      ok: true,
      notification: {
        id: inserted.id,
        recipientUserId: input.recipientUserId,
        category,
        eventType: input.eventType,
        subjectType: input.subjectType,
        subjectId: input.subjectId,
        title: input.title,
        message: input.message,
        href: input.href,
        payload: input.payload ?? {},
        channel: "in-app",
        readAt: typeof inserted.read_at === "string" ? inserted.read_at : undefined,
        createdAt: inserted.created_at,
      },
    };
  } catch (err) {
    // Unexpected exception — never propagate.
    console.error("[notifications] sendNotification threw", {
      eventType: input.eventType,
      error: err instanceof Error ? err.message : "unknown",
    });
    return { ok: false, reason: "exception" };
  }
}

// =============================================================================
// 2. listMyNotifications
// =============================================================================

/**
 * List notifications for the verified session user. The database policy
 * independently restricts SELECT to user_id = auth.uid().
 */
export async function listMyNotifications(
  query: NotificationListQuery = {}
): Promise<NotificationListResult> {
  if (!query || typeof query !== "object") {
    return { ok: false, reason: "invalid-query" };
  }
  const limit = query.limit ?? 20;
  const offset = query.offset ?? 0;
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(offset) ||
    offset < 0
  ) {
    return { ok: false, reason: "invalid-query" };
  }

  try {
    const auth = await getAuthenticatedClient();
    if (!auth.ok) return auth;

    const [{ data, error, count }, { count: unreadCount, error: unreadError }] =
      await Promise.all([
        auth.supabase
          .from("notifications")
          .select(NOTIFICATION_COLUMNS, { count: "exact" })
          .eq("user_id", auth.userId)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1),
        auth.supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", auth.userId)
          .is("read_at", null),
      ]);

    if (error || unreadError) {
      console.error("[notifications] listMyNotifications failed", {
        errorCode: error?.code ?? unreadError?.code,
      });
      return { ok: false, reason: "database-error" };
    }

    const notifications: NotificationItem[] = [];
    for (const row of data ?? []) {
      const item = mapDbToItem(row);
      if (!item) return { ok: false, reason: "invalid-database-record" };
      notifications.push(item);
    }
    return {
      ok: true,
      notifications,
      totalCount: count ?? notifications.length,
      unreadCount: unreadCount ?? 0,
    };
  } catch (error) {
    console.error("[notifications] listMyNotifications threw", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return { ok: false, reason: "exception" };
  }
}

// =============================================================================
// 3. MARK ONE READ
// =============================================================================

/**
 * Mark a notification as read only when it belongs to the verified session
 * user. RLS applies the same ownership restriction at the database layer.
 */
export async function markNotificationRead(
  notificationId: string
): Promise<NotificationReadResult> {
  if (typeof notificationId !== "string" || !isUuid(notificationId)) {
    return { ok: false, reason: "invalid-input" };
  }

  try {
    const auth = await getAuthenticatedClient();
    if (!auth.ok) return auth;

    const { data, error } = await auth.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", auth.userId)
      .select(NOTIFICATION_COLUMNS)
      .maybeSingle();

    if (error) {
      console.error("[notifications] markNotificationRead failed", {
        errorCode: error.code,
      });
      return { ok: false, reason: "database-error" };
    }
    if (!data) {
      return { ok: false, reason: "not-found" };
    }

    const notification = mapDbToItem(data);
    return notification
      ? { ok: true, notification }
      : { ok: false, reason: "invalid-database-record" };
  } catch (error) {
    console.error("[notifications] markNotificationRead threw", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return { ok: false, reason: "exception" };
  }
}

export async function markAllNotificationsRead(): Promise<NotificationBulkReadResult> {
  try {
    const auth = await getAuthenticatedClient();
    if (!auth.ok) return auth;

    const { data, error } = await auth.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", auth.userId)
      .is("read_at", null)
      .select("id");

    if (error) {
      console.error("[notifications] markAllNotificationsRead failed", {
        errorCode: error.code,
      });
      return { ok: false, reason: "database-error" };
    }

    return { ok: true, updatedCount: data?.length ?? 0 };
  } catch (error) {
    console.error("[notifications] markAllNotificationsRead threw", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return { ok: false, reason: "exception" };
  }
}