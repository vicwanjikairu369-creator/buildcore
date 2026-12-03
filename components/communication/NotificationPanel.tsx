"use client";

import * as React from "react";
import { Alert } from "@/components/ui/Alerts";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import type { NotificationCategory, NotificationItem } from "./types";

export type { NotificationCategory, NotificationItem } from "./types";

export interface NotificationPanelLabels {
  title: string;
  unreadCount: (count: number) => string;
  markAllRead: string;
  markRead: string;
  unread: string;
  filterLabel: string;
  filterAll: string;
  filterUnread: string;
  loading: string;
  errorTitle: string;
  retry: string;
  emptyAll: string;
  emptyUnread: string;
  showing: (shown: number, total: number) => string;
  categories: Record<NotificationCategory, string>;
}

export interface NotificationPanelProps {
  notifications: readonly NotificationItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void | Promise<void>;
  onSelect?: (notificationId: string) => void | Promise<void>;
  onMarkRead?: (id: string) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
  limit?: number;
  showFilter?: boolean;
  locale?: string;
  formatTimestamp?: (date: Date) => string;
  labels?: Partial<Omit<NotificationPanelLabels, "categories">> & {
    categories?: Partial<Record<NotificationCategory, string>>;
  };
  className?: string;
}

const DEFAULT_LABELS: NotificationPanelLabels = {
  title: "Notifications",
  unreadCount: (count) => `${count} unread`,
  markAllRead: "Mark all as read",
  markRead: "Mark as read",
  unread: "Unread",
  filterLabel: "Filter notifications",
  filterAll: "All",
  filterUnread: "Unread",
  loading: "Loading notifications",
  errorTitle: "Notifications could not be loaded",
  retry: "Try again",
  emptyAll: "No notifications yet.",
  emptyUnread: "No unread notifications.",
  showing: (shown, total) => `Showing ${shown} of ${total}`,
  categories: {
    message: "Message",
    project: "Project",
    quotation: "Quotation",
    enquiry: "Enquiry",
    supplier: "Supplier",
    property: "Property",
    academy: "Academy",
    account: "Account",
    announcement: "Announcement",
    admin: "Announcement",
  },
};

const ACTION_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-border-strong bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none sm:min-h-9";

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The notification action could not be completed.";
}

function formatRelativeTime(date: Date): string {
  const difference = Date.now() - date.getTime();
  const day = 24 * 60 * 60 * 1000;
  if (difference < day) {
    return new Intl.DateTimeFormat("en-KE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  }
  if (difference < 2 * day) return "Yesterday";
  if (difference < 7 * day) {
    return new Intl.DateTimeFormat("en-KE", { weekday: "short" }).format(date);
  }
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function NotificationPanel({
  notifications,
  loading = false,
  error = null,
  onRetry,
  onSelect,
  onMarkRead,
  onMarkAllRead,
  limit,
  showFilter = true,
  locale,
  formatTimestamp,
  labels,
  className = "",
}: NotificationPanelProps) {
  const t: NotificationPanelLabels = {
    ...DEFAULT_LABELS,
    ...labels,
    categories: { ...DEFAULT_LABELS.categories, ...labels?.categories },
  };
  const headingId = React.useId();
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [operationError, setOperationError] = React.useState<string | null>(null);
  const inFlight = React.useRef(new Set<string>());
  const [busy, setBusy] = React.useState<readonly string[]>([]);
  const selectButtons = React.useRef(new Map<string, HTMLButtonElement>());
  const dateFormat = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    [locale],
  );

  const run = async (key: string, action: () => void | Promise<void>) => {
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    setBusy([...inFlight.current]);
    setOperationError(null);
    try {
      await action();
    } catch (actionError) {
      setOperationError(getErrorMessage(actionError));
    } finally {
      inFlight.current.delete(key);
      setBusy([...inFlight.current]);
    }
  };

  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const activeFilter = showFilter ? filter : "all";
  const filtered =
    activeFilter === "unread"
      ? notifications.filter((notification) => !notification.read)
      : notifications;
  const visible =
    limit === undefined ? filtered : filtered.slice(0, Math.max(0, limit));
  const showControls = !loading && !error;

  const renderTime = (notification: NotificationItem) => {
    const date = new Date(notification.createdAt);
    if (Number.isNaN(date.getTime())) return null;
    return (
      <time
        dateTime={date.toISOString()}
        suppressHydrationWarning
        className="text-[12px] text-grey-medium"
      >
        {formatTimestamp
          ? formatTimestamp(date)
          : locale
            ? dateFormat.format(date)
            : formatRelativeTime(date)}
      </time>
    );
  };

  const renderItem = (notification: NotificationItem) => {
    const unread = !notification.read;
    const message = notification.message ?? notification.description;
    const content = (
      <>
        {notification.icon && (
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-grey-medium"
          >
            {notification.icon}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start gap-2">
            {unread && (
              <span
                aria-hidden="true"
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue"
              />
            )}
            <span
              className={`min-w-0 break-words text-[14px] leading-snug text-black ${
                unread ? "font-semibold" : "font-medium"
              }`}
            >
              {unread && <span className="sr-only">{t.unread}: </span>}
              {notification.title}
            </span>
          </span>
          {message && (
            <span className="break-words text-[13px] leading-snug text-grey-medium">
              {message}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge size="sm" variant="neutral">
              {t.categories[notification.category]}
            </Badge>
            {renderTime(notification)}
            {notification.actionLabel && (
              <span className="text-[13px] font-medium text-black underline underline-offset-2">
                {notification.actionLabel}
              </span>
            )}
          </span>
        </span>
      </>
    );
    const rowClass =
      "flex min-w-0 flex-1 items-start gap-3 px-3 py-3 text-start sm:px-4";
    const readKey = `read:${notification.id}`;

    return (
      <li
        key={notification.id}
        className={`flex min-w-0 flex-col sm:flex-row sm:items-start ${
          unread ? "bg-blue/5" : ""
        }`}
      >
        {onSelect ? (
          <button
            type="button"
            ref={(element) => {
              if (element) selectButtons.current.set(notification.id, element);
              else selectButtons.current.delete(notification.id);
            }}
            aria-busy={busy.includes(`select:${notification.id}`) || undefined}
            onClick={() =>
              void run(`select:${notification.id}`, () => onSelect(notification.id))
            }
            className={`${rowClass} rounded-sm transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-inset motion-reduce:transition-none`}
          >
            {content}
          </button>
        ) : (
          <div className={rowClass}>{content}</div>
        )}
        {unread && onMarkRead && (
          <button
            type="button"
            disabled={busy.includes(readKey)}
            aria-label={`${t.markRead}: ${notification.title}`}
            onClick={() =>
              void run(readKey, async () => {
                await onMarkRead(notification.id);
                selectButtons.current.get(notification.id)?.focus();
              })
            }
            className={`${ACTION_BUTTON} mx-3 mb-3 self-start sm:mx-0 sm:me-4 sm:mt-3`}
          >
            {busy.includes(readKey) && (
              <Spinner size="sm" variant="grey" label="" />
            )}
            {t.markRead}
          </button>
        )}
      </li>
    );
  };

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={loading || undefined}
      className={`flex min-h-0 w-full min-w-0 flex-col bg-white ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id={headingId} className="text-[16px] font-semibold text-black">
            {t.title}
          </h2>
          <span role="status">
            {unreadCount > 0 && (
              <Badge variant="primary" size="sm">
                {t.unreadCount(unreadCount)}
              </Badge>
            )}
          </span>
        </div>
        {showControls && onMarkAllRead && (
          <button
            type="button"
            disabled={unreadCount === 0 || busy.includes("all")}
            onClick={() => void run("all", onMarkAllRead)}
            className={ACTION_BUTTON}
          >
            {busy.includes("all") && <Spinner size="sm" variant="grey" label="" />}
            {t.markAllRead}
          </button>
        )}
      </div>

      {showControls && showFilter && (
        <div
          role="group"
          aria-label={t.filterLabel}
          className="flex flex-wrap gap-2 border-b border-border-subtle px-4 py-2"
        >
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={activeFilter === value}
              onClick={() => setFilter(value)}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-[13px] font-medium transition-colors duration-150 motion-reduce:transition-none ${
                activeFilter === value
                  ? "border-black bg-black text-white"
                  : "border-border-strong bg-white text-black hover:bg-grey-light"
              }`}
            >
              {value === "all" ? t.filterAll : t.filterUnread}
              <span className="ms-1.5 tabular-nums">
                {value === "all" ? notifications.length : unreadCount}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {operationError && (
          <p role="alert" className="border-b border-border-subtle px-4 py-3 text-[13px] text-black">
            {operationError}
          </p>
        )}
        {loading ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 px-4 py-10 text-[14px] text-grey-medium"
          >
            <Spinner size="sm" variant="grey" label="" />
            {t.loading}
          </div>
        ) : error ? (
          <div className="p-4">
            <Alert
              variant="error"
              title={t.errorTitle}
              action={
                onRetry && (
                  <button
                    type="button"
                    onClick={() => void run("retry", onRetry)}
                    disabled={busy.includes("retry")}
                    className="inline-flex min-h-11 items-center rounded-sm border border-white px-3 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60 motion-reduce:transition-none sm:min-h-9"
                  >
                    {t.retry}
                  </button>
                )
              }
            >
              {error}
            </Alert>
          </div>
        ) : null}
        {!loading && !error && visible.length === 0 && (
          <p className="px-4 py-10 text-center text-[14px] text-grey-medium">
            {activeFilter === "unread" && notifications.length > 0
              ? t.emptyUnread
              : t.emptyAll}
          </p>
        )}
        {!loading && !error && visible.length > 0 && (
          <>
            <ul role="list" className="divide-y divide-border-subtle">
              {visible.map(renderItem)}
            </ul>
            {visible.length < filtered.length && (
              <p className="border-t border-border-subtle px-4 py-2 text-[12px] text-grey-medium">
                {t.showing(visible.length, filtered.length)}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
