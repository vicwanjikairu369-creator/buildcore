"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  NotificationPanel,
  type NotificationItem as CentreNotificationItem,
} from "@/components/communication/NotificationCentre";
import type {
  NotificationCategory,
  NotificationItem,
} from "@/components/communication/types";
import { useTranslation } from "@/lib/i18n/use-locale";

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
] as const satisfies readonly NotificationCategory[];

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

async function readListResponse(response: Response): Promise<NotificationListResponse> {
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
    !("totalCount" in body) ||
    typeof body.totalCount !== "number" ||
    !("unreadCount" in body) ||
    typeof body.unreadCount !== "number"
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
    totalCount: body.totalCount,
    unreadCount: body.unreadCount,
  };
}

export function NotificationCentreClient() {
  const { locale, t } = useTranslation();
  const router = useRouter();
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [moreError, setMoreError] = React.useState<string | null>(null);

  const loadPage = React.useCallback(async (offset: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      setError(null);
    }
    try {
      const response = await fetch(`/api/notifications?limit=20&offset=${offset}`, {
        cache: "no-store",
      });
      const result = await readListResponse(response);
      setNotifications((current) =>
        append ? [...current, ...result.notifications] : result.notifications
      );
      setTotalCount(result.totalCount);
      setUnreadCount(result.unreadCount);
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : "Notifications could not be loaded.";
      if (append) setMoreError(message);
      else setError(message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  React.useEffect(() => {
    void loadPage(0, false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadPage(0, false);
    }, 60_000);
    const onFocus = () => void loadPage(0, false);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadPage]);

  const markRead = React.useCallback(async (id: string) => {
    const response = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
      method: "PATCH",
    });
    const body: unknown = await response.json();
    if (
      !response.ok ||
      typeof body !== "object" ||
      body === null ||
      !("ok" in body) ||
      body.ok !== true
    ) {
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
    if (
      !response.ok ||
      typeof body !== "object" ||
      body === null ||
      !("ok" in body) ||
      body.ok !== true
    ) {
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
      if (notification.href) router.push(notification.href);
    },
    [markRead, router]
  );

  const loadMore = async () => {
    setMoreError(null);
    await loadPage(notifications.length, true);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-black sm:px-6 lg:py-12">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
          {t("dashboard.workspace")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t("notifications.title")}</h1>
        <p className="mt-2 text-sm text-grey-medium">
          {t("notifications.description")}
        </p>
      </header>
      <NotificationPanel
        locale={locale}
        labels={{
          title: t("notifications.title"),
          markAllRead: t("notifications.markAllRead"),
          unreadCount: (count) => `${count} ${t("notifications.unread")}`,
          loading: t("common.loading"),
          retry: t("common.retry"),
          emptyAll: t("common.empty"),
        }}
        notifications={notifications}
        loading={loading}
        error={error}
        onRetry={() => loadPage(0, false)}
        onSelect={selectNotification}
        onMarkRead={markRead}
        onMarkAllRead={markAllRead}
        className="min-h-[18rem] rounded-md border border-border-hairline"
      />
      {!loading && !error && notifications.length < totalCount && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            className="inline-flex min-h-11 items-center rounded-sm border border-border-strong bg-white px-4 text-sm font-medium text-black hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
      {moreError && (
        <p role="alert" className="mt-3 text-center text-sm text-[#D92D20]">
          {moreError}
        </p>
      )}
      <p className="sr-only" role="status">
        {unreadCount > 0 ? `${unreadCount} unread notifications` : "No unread notifications"}
      </p>
    </div>
  );
}
