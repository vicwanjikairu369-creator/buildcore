"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  NotificationPanel,
  type NotificationItem as CentreNotificationItem,
} from "@/components/communication/NotificationCentre";
import type { NotificationItem } from "@/components/communication/types";

interface NotificationListResponse {
  readonly notifications: NotificationItem[];
  readonly totalCount: number;
  readonly unreadCount: number;
}

const CATEGORIES = [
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
] as const;

function isNotificationItem(value: unknown): value is NotificationItem {
  if (typeof value !== "object" || value === null) return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "category" in value &&
    typeof value.category === "string" &&
    CATEGORIES.some((category) => category === value.category) &&
    "createdAt" in value &&
    typeof value.createdAt === "string" &&
    "read" in value &&
    typeof value.read === "boolean" &&
    (!("message" in value) ||
      value.message === undefined ||
      typeof value.message === "string") &&
    (!("href" in value) ||
      value.href === undefined ||
      typeof value.href === "string")
  );
}

async function parseResponse(response: Response): Promise<NotificationListResponse> {
  const body: unknown = await response.json();
  if (
    !response.ok ||
    typeof body !== "object" ||
    body === null ||
    !("ok" in body) ||
    body.ok !== true ||
    !("notifications" in body) ||
    !Array.isArray(body.notifications) ||
    !body.notifications.every(isNotificationItem) ||
    !("unreadCount" in body) ||
    typeof body.unreadCount !== "number" ||
    !("totalCount" in body) ||
    typeof body.totalCount !== "number"
  ) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "object" &&
      body.error !== null &&
      "message" in body.error &&
      typeof body.error.message === "string"
        ? body.error.message
        : "Notifications could not be loaded.";
    throw new Error(message);
  }
  return {
    notifications: body.notifications,
    unreadCount: body.unreadCount,
    totalCount: body.totalCount,
  };
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/notifications?limit=5&offset=0", {
        cache: "no-store",
      });
      const result = await parseResponse(response);
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Notifications could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  React.useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const markRead = React.useCallback(async (id: string) => {
    const response = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
      method: "PATCH",
    });
    const body: unknown = await response.json();
    if (!response.ok || typeof body !== "object" || body === null || !("ok" in body) || body.ok !== true) {
      throw new Error("This notification could not be marked as read.");
    }
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? { ...notification, read: true } : notification
      )
    );
    setUnreadCount((current) =>
      notifications.some((notification) => notification.id === id && !notification.read)
        ? Math.max(0, current - 1)
        : current
    );
  }, [notifications]);

  const markAllRead = React.useCallback(async () => {
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "mark-all-read" }),
    });
    const body: unknown = await response.json();
    if (!response.ok || typeof body !== "object" || body === null || !("ok" in body) || body.ok !== true) {
      throw new Error("Notifications could not be marked as read.");
    }
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, read: true }))
    );
    setUnreadCount(0);
  }, []);

  const selectNotification = React.useCallback(
    async (notification: CentreNotificationItem) => {
      if (!notification.read) await markRead(notification.id);
      setOpen(false);
      if (notification.href) router.push(notification.href);
    },
    [markRead, router]
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        aria-controls="dashboard-notification-panel"
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-black transition-colors hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span aria-hidden="true" className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div
          id="dashboard-notification-panel"
          className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-border-hairline bg-white shadow-lg"
        >
          <NotificationPanel
            notifications={notifications}
            loading={loading}
            error={error}
            onRetry={refresh}
            onSelect={selectNotification}
            onMarkRead={markRead}
            onMarkAllRead={markAllRead}
            showFilter={false}
            className="max-h-[70vh]"
          />
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-border-hairline px-4 py-3 text-center text-sm font-medium text-blue hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
