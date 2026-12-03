import React from "react";
import Link from "next/link";
import { StatusIndicator, StatusVariant } from "@/components/ui/StatusIndicator";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";

function AdaptiveLink({
  href,
  className,
  children,
  onClick,
}: {
  href?: string;
  className: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return href ? (
    <Link href={href} className={className} onClick={onClick}>{children}</Link>
  ) : (
    <div className={className} onClick={onClick}>{children}</div>
  );
}

// --- Types ---
export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export type Notification = {
  id: string;
  title: string;
  message?: string;
  /** Category id — must match one of the categories in `categories` prop */
  category: string;
  /** ISO timestamp */
  timestamp: string;
  read: boolean;
  /** Optional destination URL */
  href?: string;
  /** Optional icon (overrides avatar) */
  icon?: React.ReactNode;
  /** Optional actor avatar */
  actor?: {
    name: string;
    avatarUrl?: string;
  };
  /** Optional priority */
  priority?: NotificationPriority;
  /** Optional status indicator */
  status?: StatusVariant;
};

export type NotificationCategory = {
  id: string;
  label: string;
};

type NotificationCenterProps = {
  /** Full list of notifications (parent-scoped — never pass other users' notifications) */
  notifications: Notification[];
  /** Available categories for filtering */
  categories?: NotificationCategory[];
  /** Currently active category (null = all) */
  activeCategory?: string | null;
  /** Callback when a category is clicked. If omitted, filter bar is hidden. */
  onCategoryChange?: (categoryId: string | null) => void;
  /** Callback when a notification is marked as read/unread */
  onMarkRead?: (id: string, read: boolean) => void;
  /** Callback when all notifications are marked as read */
  onMarkAllRead?: () => void;
  /** Callback when a notification is opened (in addition to href navigation) */
  onNotificationOpen?: (notification: Notification) => void;
  /** Callback when notification settings is clicked */
  onOpenSettings?: () => void;
  /** Loading state */
  isLoading?: boolean;
  /** Error message (parent controls error text) */
  error?: string | null;
  /** Retry callback (for error state) */
  onRetry?: () => void;
  /** Pagination: current page (1-indexed) */
  currentPage?: number;
  /** Pagination: page size */
  pageSize?: number;
  /** Pagination: total pages */
  totalPages?: number;
  /** Pagination: callback */
  onPageChange?: (page: number) => void;
  /** Custom class */
  className?: string;
};

// --- Date grouping ---
type DateGroup = {
  label: string;
  items: Notification[];
};

const groupByDate = (notifications: Notification[]): DateGroup[] => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const groups: {
    Today: Notification[];
    Yesterday: Notification[];
    "This week": Notification[];
    Earlier: Notification[];
  } = {
    Today: [],
    Yesterday: [],
    "This week": [],
    Earlier: [],
  };

  notifications.forEach((n) => {
    const d = new Date(n.timestamp);
    if (isNaN(d.getTime())) {
      groups.Earlier.push(n);
      return;
    }
    d.setHours(0, 0, 0, 0);
    if (d >= today) groups.Today.push(n);
    else if (d >= yesterday) groups.Yesterday.push(n);
    else if (d >= weekAgo) groups["This week"].push(n);
    else groups.Earlier.push(n);
  });

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
};

const formatTimestamp = (iso: string): string => {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

// --- Priority badge ---
const PRIORITY_STYLES: Record<NotificationPriority, string> = {
  low: "",
  normal: "",
  high: "bg-[#E6A23C]/10 text-[#B45309]",
  urgent: "bg-[#D92D20]/10 text-[#D92D20]",
};

const PRIORITY_LABELS: Record<NotificationPriority, string> = {
  low: "",
  normal: "",
  high: "High priority",
  urgent: "Urgent",
};

// --- Single notification row ---
function NotificationRow({
  notification,
  onMarkRead,
  onOpen,
}: {
  notification: Notification;
  onMarkRead?: (id: string, read: boolean) => void;
  onOpen?: (notification: Notification) => void;
}) {
  const isUnread = !notification.read;
  const timestamp = formatTimestamp(notification.timestamp);
  const showPriority =
    notification.priority === "high" || notification.priority === "urgent";


  return (
    <li
      data-unread={isUnread || undefined}
      className={`relative flex items-start gap-3 p-4 border-b border-[#E4E6EB] last:border-0 ${
        isUnread ? "bg-[#0866FF]/5" : "bg-white"
      }`}
    >
      {/* Unread indicator dot */}
      {isUnread && (
        <span
          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#0866FF]"
          aria-label="Unread"
        />
      )}

      {/* Avatar or icon */}
      <div className="shrink-0">
        {notification.actor?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={notification.actor.avatarUrl}
            alt={notification.actor.name}
            className="w-9 h-9 rounded-full object-cover border border-[#E4E6EB]"
          />
        ) : notification.icon ? (
          <div className="w-9 h-9 rounded-full bg-[#F2F4F7] text-[#65676B] flex items-center justify-center">
            {notification.icon}
          </div>
        ) : (
          <div
            className="w-9 h-9 rounded-full bg-[#F2F4F7] flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="w-2 h-2 rounded-full bg-[#65676B]" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <AdaptiveLink
          href={notification.href}
          onClick={() => onOpen?.(notification)}
          className={`block rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2 ${
            notification.href ? "hover:opacity-90 transition-opacity" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <p
                className={`text-sm ${
                  isUnread
                    ? "font-semibold text-[#171717]"
                    : "font-medium text-[#65676B]"
                } line-clamp-2`}
              >
                {notification.title}
              </p>
              {notification.message && (
                <p className="text-xs text-[#65676B] mt-0.5 line-clamp-2">
                  {notification.message}
                </p>
              )}
            </div>
            {showPriority && notification.priority && (
              <span
                className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${PRIORITY_STYLES[notification.priority]}`}
              >
                {PRIORITY_LABELS[notification.priority]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-1.5 text-[10px] text-[#65676B] flex-wrap">
            <time dateTime={notification.timestamp}>{timestamp}</time>
            {notification.status && (
              <>
                <span aria-hidden="true">·</span>
                <StatusIndicator status={notification.status} variant="subtle" />
              </>
            )}
          </div>
        </AdaptiveLink>
      </div>

      {/* Mark read/unread button */}
      {onMarkRead && (
        <button
          type="button"
          onClick={() => onMarkRead(notification.id, !notification.read)}
          aria-label={isUnread ? "Mark as read" : "Mark as unread"}
          className="shrink-0 w-8 h-8 flex items-center justify-center rounded-md text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
        >
          {isUnread ? (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          )}
        </button>
      )}
    </li>
  );
}

// --- Main Component ---
export function NotificationCenter({
  notifications,
  categories,
  activeCategory = null,
  onCategoryChange,
  onMarkRead,
  onMarkAllRead,
  onNotificationOpen,
  onOpenSettings,
  isLoading = false,
  error,
  onRetry,
  currentPage,
  pageSize,
  totalPages,
  onPageChange,
  className = "",
}: NotificationCenterProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  // --- Error state ---
  if (error) {
    return (
      <div className={`w-full ${className}`}>
        <ErrorState
          title="Unable to load notifications"
          description={error}
          onRetry={onRetry}
        />
      </div>
    );
  }

  // --- Loading state ---
  if (isLoading) {
    return (
      <div className={`w-full ${className}`}>
        <LoadingState message="Loading notifications..." />
      </div>
    );
  }

  // --- Empty state ---
  if (!notifications || notifications.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        <EmptyState
          bordered
          icon={
            <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
          }
          title="You're all caught up"
          description="No notifications to show right now. We'll let you know when something needs your attention."
        />
      </div>
    );
  }

  const groups = groupByDate(notifications);
  const showPagination =
    currentPage !== undefined &&
    pageSize !== undefined &&
    totalPages !== undefined &&
    onPageChange !== undefined &&
    totalPages > 1;

  return (
    <div className={`w-full ${className}`}>
      {/* Header bar */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-[#171717]">Notifications</h2>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0866FF] text-white">
              {unreadCount} new
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-medium text-[#0866FF] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded px-1"
            >
              Mark all as read
            </button>
          )}
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Notification settings"
              className="p-1.5 text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Category filter bar */}
      {categories && categories.length > 0 && onCategoryChange && (
        <div
          role="group"
          aria-label="Filter by category"
          className="flex flex-wrap items-center gap-1.5 mb-4"
        >
          <button
            type="button"
            onClick={() => onCategoryChange(null)}
            aria-pressed={activeCategory === null}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] ${
              activeCategory === null
                ? "bg-[#0866FF] text-white"
                : "bg-[#F2F4F7] text-[#171717] hover:bg-[#E4E6EB]"
            }`}
          >
            All
          </button>
          {categories.map((cat) => {
            const count = notifications.filter((n) => n.category === cat.id && !n.read).length;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                aria-pressed={isActive}
                className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] ${
                  isActive
                    ? "bg-[#0866FF] text-white"
                    : "bg-[#F2F4F7] text-[#171717] hover:bg-[#E4E6EB]"
                }`}
              >
                {cat.label}
                {count > 0 && (
                  <span className={`ml-1.5 ${isActive ? "opacity-80" : "text-[#65676B]"}`}>
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Notification groups */}
      <div className="bg-white border border-[#E4E6EB] rounded-lg overflow-hidden">
        {groups.map((group, groupIndex) => (
          <div key={group.label}>
            <div className="px-4 py-2 bg-[#F2F4F7] border-b border-[#E4E6EB]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#65676B]">
                {group.label}
              </p>
            </div>
            <ul className="list-none m-0 p-0">
              {group.items.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  onMarkRead={onMarkRead}
                  onOpen={onNotificationOpen}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {showPagination && (
        <div className="mt-4">
          <Pagination
            currentPage={currentPage!}
            totalPages={totalPages!}
            onPageChange={onPageChange!}
            totalResults={totalPages! * pageSize!}
            itemsPerPage={pageSize!}
          />
        </div>
      )}
    </div>
  );
}