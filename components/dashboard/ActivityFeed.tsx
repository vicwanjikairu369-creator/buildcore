import React from "react";
import Link from "next/link";
import { StatusIndicator, StatusVariant } from "@/components/ui/StatusIndicator";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Timeline, TimelineItem } from "@/components/ui/Timeline";

// --- Types ---
export type ActivityItem = {
  id: string;
  title: string;
  description?: string;
  timestamp: string;
  timestampLabel?: string;
  category?: string;
  status?: StatusVariant;
  href?: string;
  actor?: {
    name: string;
    avatarUrl?: string;
    initials?: string;
  };
  icon?: React.ReactNode;
};

type ActivityFeedVariant = "rows" | "timeline";

type ActivityFeedProps = {
  activities: ActivityItem[];
  variant?: ActivityFeedVariant;
  sortOrder?: "asc" | "desc";
  maxItems?: number;
  viewAllHref?: string;
  viewAllLabel?: string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
};

// --- Helpers ---
const safeSort = (activities: ActivityItem[], order: "asc" | "desc") => {
  return [...activities].sort((a, b) => {
    const at = new Date(a.timestamp).getTime();
    const bt = new Date(b.timestamp).getTime();
    if (isNaN(at) || isNaN(bt)) return 0;
    return order === "asc" ? at - bt : bt - at;
  });
};

const formatDate = (iso: string): string => {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

function ActorAvatar({ actor }: { actor: NonNullable<ActivityItem["actor"]> }) {
  const initials =
    actor.initials ||
    actor.name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

  if (actor.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={actor.avatarUrl}
        alt={actor.name}
        className="w-8 h-8 rounded-full object-cover border border-[#E4E6EB] shrink-0"
      />
    );
  }

  return (
    <div
      className="w-8 h-8 rounded-full bg-[#0866FF]/10 text-[#0866FF] text-xs font-semibold flex items-center justify-center shrink-0"
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

function ActivityRow({
  activity,
  isLast,
}: {
  activity: ActivityItem;
  isLast: boolean;
}) {
  const timestamp = activity.timestampLabel || formatDate(activity.timestamp);
  const className = `block px-4 py-3 ${
    !isLast ? "border-b border-[#E4E6EB]" : ""
  } ${activity.href ? "hover:bg-[#F2F4F7] transition-colors" : ""}`;
  const content = (
    <>
      <div className="flex items-start gap-3">
        {activity.actor ? (
          <ActorAvatar actor={activity.actor} />
        ) : activity.icon ? (
          <div className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-[#F2F4F7] text-[#65676B]">
            {activity.icon}
          </div>
        ) : (
          <div
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-[#F2F4F7]"
            aria-hidden="true"
          >
            <span className="w-2 h-2 rounded-full bg-[#65676B]" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#171717] line-clamp-2">
                {activity.title}
              </p>
              {activity.description && (
                <p className="text-xs text-[#65676B] mt-0.5 line-clamp-2">
                  {activity.description}
                </p>
              )}
            </div>
            {activity.status && (
              <StatusIndicator status={activity.status} variant="compact" />
            )}
          </div>

          <div className="flex items-center gap-2 mt-1 text-[10px] text-[#65676B] flex-wrap">
            <time dateTime={activity.timestamp}>{timestamp}</time>
            {activity.category && (
              <>
                <span aria-hidden="true">·</span>
                <span className="uppercase tracking-wider">{activity.category}</span>
              </>
            )}
            {activity.actor && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activity.actor.name}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
  return activity.href ? (
    <Link href={activity.href} className={className}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

export function ActivityFeed({
  activities,
  variant = "rows",
  sortOrder = "desc",
  maxItems,
  viewAllHref,
  viewAllLabel = "View all activity",
  isLoading = false,
  error,
  onRetry,
  emptyTitle = "No activity yet",
  emptyDescription = "Activity will appear here as you use BuildCore.",
  className = "",
}: ActivityFeedProps) {
  if (error) {
    return (
      <div className={`w-full ${className}`}>
        <ErrorState
          variant="compact"
          title="Unable to load activity"
          description={error}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={`w-full ${className}`}>
        <LoadingState variant="compact" message="Loading activity..." />
      </div>
    );
  }

  if (!activities || activities.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        <EmptyState
          variant="compact"
          bordered
          title={emptyTitle}
          description={emptyDescription}
        />
      </div>
    );
  }

  const sorted = safeSort(activities, sortOrder);
  const displayItems = maxItems ? sorted.slice(0, maxItems) : sorted;
  const hasMore = maxItems !== undefined && sorted.length > maxItems;

  if (variant === "timeline") {
    const timelineItems: TimelineItem[] = displayItems.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      date: a.timestamp,
      status: a.status,
      icon: a.icon,
      category: a.category,
      attributedTo: a.actor?.name,
      avatar: a.actor?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.actor.avatarUrl} alt={a.actor.name} className="w-full h-full object-cover" />
      ) : undefined,
    }));

    return (
      <div className={`w-full ${className}`}>
        <Timeline items={timelineItems} order={sortOrder === "asc" ? "asc" : "desc"} />
        {hasMore && viewAllHref && (
          <div className="mt-4 text-center">
            <Link
              href={viewAllHref}
              className="inline-block text-sm font-medium text-[#0866FF] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded px-2"
            >
              {viewAllLabel}
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`}>
      <ul className="bg-white border border-[#E4E6EB] rounded-lg overflow-hidden list-none m-0 p-0">
        {displayItems.map((activity, index) => (
          <li key={activity.id}>
            <ActivityRow
              activity={activity}
              isLast={index === displayItems.length - 1 && !hasMore}
            />
          </li>
        ))}
      </ul>

      {hasMore && viewAllHref && (
        <div className="mt-3 text-center">
          <Link
            href={viewAllHref}
            className="inline-block text-sm font-medium text-[#0866FF] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded px-2"
          >
            {viewAllLabel}
          </Link>
        </div>
      )}
    </div>
  );
}