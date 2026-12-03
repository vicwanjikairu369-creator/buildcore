import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationListQuery,
  type NotificationListResult,
  type NotificationReadResult,
} from "@/features/notifications/service";
import type { NotificationItem } from "@/components/communication/types";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export interface NotificationErrorBody {
  readonly ok: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
  };
}

export interface NotificationListResponseBody {
  readonly ok: true;
  readonly notifications: NotificationItem[];
  readonly totalCount: number;
  readonly unreadCount: number;
}

export interface NotificationReadResponseBody {
  readonly ok: true;
  readonly notification: NotificationItem;
}

export interface NotificationBulkReadResponseBody {
  readonly ok: true;
  readonly updatedCount: number;
}

export interface NotificationHandlerResult {
  readonly status: number;
  readonly body:
    | NotificationListResponseBody
    | NotificationReadResponseBody
    | NotificationBulkReadResponseBody
    | NotificationErrorBody;
}

function statusForReason(reason: string): number {
  switch (reason) {
    case "unauthenticated":
    case "auth-error":
      return 401;
    case "invalid-input":
    case "invalid-query":
      return 400;
    case "not-found":
      return 404;
    case "database-error":
      return 503;
    default:
      return 500;
  }
}

function errorBody(reason: string, message: string): NotificationErrorBody {
  return { ok: false, error: { code: reason, message } };
}

function parseListQuery(
  rawLimit: string | null | undefined,
  rawOffset: string | null | undefined
): NotificationListQuery | null {
  let limit = DEFAULT_LIMIT;
  let offset = 0;

  if (rawLimit != null) {
    const parsed = Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
      return null;
    }
    limit = parsed;
  }
  if (rawOffset != null) {
    const parsed = Number(rawOffset);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100_000) {
      return null;
    }
    offset = parsed;
  }

  return { limit, offset };
}

function listErrorMessage(reason: string): string {
  if (reason === "unauthenticated" || reason === "auth-error") {
    return "You must be logged in to view notifications.";
  }
  if (reason === "invalid-query") return "Invalid pagination parameters.";
  if (reason === "database-error") return "Notifications are temporarily unavailable.";
  return "Could not load notifications.";
}

function readErrorMessage(reason: string): string {
  if (reason === "unauthenticated" || reason === "auth-error") {
    return "You must be logged in.";
  }
  if (reason === "invalid-input") return "Invalid notification ID.";
  if (reason === "not-found") return "Notification not found.";
  if (reason === "database-error") return "Notifications are temporarily unavailable.";
  return "Could not update this notification.";
}

export async function listNotifications(params: {
  readonly rawLimit?: string | null;
  readonly rawOffset?: string | null;
}): Promise<NotificationHandlerResult> {
  const query = parseListQuery(params.rawLimit, params.rawOffset);
  if (!query) {
    return {
      status: 400,
      body: errorBody("invalid-query", "Invalid pagination parameters."),
    };
  }

  let result: NotificationListResult;
  try {
    result = await listMyNotifications(query);
  } catch (error) {
    console.error("[notifications-route] Unexpected throw (list)", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return {
      status: 500,
      body: errorBody("exception", "An unexpected error occurred."),
    };
  }

  if (!result.ok) {
    return {
      status: statusForReason(result.reason),
      body: errorBody(result.reason, listErrorMessage(result.reason)),
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      notifications: result.notifications,
      totalCount: result.totalCount,
      unreadCount: result.unreadCount,
    },
  };
}

export async function markAsRead(params: {
  readonly notificationId: string;
}): Promise<NotificationHandlerResult> {
  let result: NotificationReadResult;
  try {
    result = await markNotificationRead(params.notificationId);
  } catch (error) {
    console.error("[notifications-route] Unexpected throw (read)", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return {
      status: 500,
      body: errorBody("exception", "An unexpected error occurred."),
    };
  }

  if (!result.ok) {
    return {
      status: statusForReason(result.reason),
      body: errorBody(result.reason, readErrorMessage(result.reason)),
    };
  }

  return {
    status: 200,
    body: { ok: true, notification: result.notification },
  };
}

export async function markAllAsRead(): Promise<NotificationHandlerResult> {
  const result = await markAllNotificationsRead();
  if (!result.ok) {
    return {
      status: statusForReason(result.reason),
      body: errorBody(result.reason, readErrorMessage(result.reason)),
    };
  }

  return {
    status: 200,
    body: { ok: true, updatedCount: result.updatedCount },
  };
}
