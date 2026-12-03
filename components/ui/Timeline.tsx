import React from "react";
import { StatusIndicator, StatusVariant } from "./StatusIndicator";

// --- Types ---
export type TimelineItem = {
  id: string;
  title: string;
  description?: string;
  /** ISO date or display string */
  date: string;
  /** Optional time (e.g., "14:30") */
  time?: string;
  /** Status key (must match StatusIndicator variants) */
  status?: StatusVariant;
  /** Optional custom icon (overrides the status dot) */
  icon?: React.ReactNode;
  /** Optional avatar/attribution */
  avatar?: React.ReactNode;
  /** Optional attribution name */
  attributedTo?: string;
  /** Optional category label */
  category?: string;
  /** Optional supplementary metadata (key-value pairs) */
  metadata?: { label: string; value: string }[];
  /** Optional click handler (makes the item interactive) */
  onClick?: () => void;
};

type TimelineProps = {
  items: TimelineItem[];
  /** Order of items */
  order?: "asc" | "desc";
  /** Optional empty state content */
  emptyContent?: React.ReactNode;
  /** Custom class for the wrapper */
  className?: string;
};

// --- Helpers ---
const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// --- Icon per status (used only if no custom icon) ---
const STATUS_ICON: Record<StatusVariant, React.ReactNode> = {
  completed: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  ),
  "in-progress": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="8" />
      <path strokeLinecap="round" d="M12 8v4l2 2" />
    </svg>
  ),
  pending: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="8" />
      <path strokeLinecap="round" d="M12 7v5l3 3" />
    </svg>
  ),
  "under-review": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="8" />
      <path strokeLinecap="round" d="M12 8v4l2 2" />
    </svg>
  ),
  failed: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
  // Fallback for other statuses (reuse pending icon)
  active: null,
  inactive: null,
  approved: null,
  rejected: null,
  cancelled: null,
  verified: null,
  unverified: null,
  draft: null,
  published: null,
  processing: null,
} as Record<StatusVariant, React.ReactNode>;

const getStatusColor = (status?: StatusVariant): string => {
  if (!status) return "bg-[#E4E6EB] text-[#65676B] border-[#E4E6EB]";
  const map: Record<string, string> = {
    completed: "bg-[#16A36A] text-white border-[#16A36A]",
    approved: "bg-[#16A36A] text-white border-[#16A36A]",
    verified: "bg-[#16A36A] text-white border-[#16A36A]",
    "in-progress": "bg-[#0866FF] text-white border-[#0866FF]",
    active: "bg-[#0866FF] text-white border-[#0866FF]",
    processing: "bg-[#0866FF] text-white border-[#0866FF]",
    pending: "bg-[#E6A23C] text-white border-[#E6A23C]",
    "under-review": "bg-[#E6A23C] text-white border-[#E6A23C]",
    failed: "bg-[#D92D20] text-white border-[#D92D20]",
    rejected: "bg-[#D92D20] text-white border-[#D92D20]",
  };
  return map[status] || "bg-[#F2F4F7] text-[#65676B] border-[#E4E6EB]";
};

export function Timeline({
  items,
  order = "desc",
  emptyContent,
  className = "",
}: TimelineProps) {
  // --- Empty state ---
  if (items.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        {emptyContent || (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <svg
              className="w-10 h-10 text-[#65676B] mb-3 opacity-50"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm text-[#65676B]">No timeline events yet.</p>
          </div>
        )}
      </div>
    );
  }

  // --- Sort ---
  const sorted = [...items].sort((a, b) => {
    const at = new Date(a.date).getTime();
    const bt = new Date(b.date).getTime();
    if (isNaN(at) || isNaN(bt)) return 0;
    return order === "asc" ? at - bt : bt - at;
  });

  return (
    <div className={`w-full ${className}`}>
      <ol className="relative space-y-4">
        {sorted.map((item, index) => {
          const isLast = index === sorted.length - 1;
          const statusColor = getStatusColor(item.status);
          const isInteractive = !!item.onClick;

          return (
            <li key={item.id} className="relative pl-10">
              {/* Connector line */}
              {!isLast && (
                <span
                  className="absolute left-3.5 top-8 bottom-0 w-px bg-[#E4E6EB]"
                  aria-hidden="true"
                />
              )}

              {/* Marker */}
              <div
                className={`absolute left-0 top-0 flex items-center justify-center w-7 h-7 rounded-full border-2 z-10 ${statusColor}`}
                aria-hidden={!item.status}
              >
                {item.icon ? (
                  <span className="w-4 h-4 flex items-center justify-center">{item.icon}</span>
                ) : item.status && STATUS_ICON[item.status] ? (
                  STATUS_ICON[item.status]
                ) : (
                  <span className="w-2 h-2 rounded-full bg-current" />
                )}
              </div>

              {/* Content card */}
              <div
                onClick={item.onClick}
                role={isInteractive ? "button" : undefined}
                tabIndex={isInteractive ? 0 : undefined}
                onKeyDown={
                  isInteractive
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          item.onClick?.();
                        }
                      }
                    : undefined
                }
                className={`bg-white border border-[#E4E6EB] rounded-lg p-4 transition-colors
                  ${isInteractive
                    ? "cursor-pointer hover:border-[#0866FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
                    : ""
                  }
                `}
              >
                {/* Header: Title + Status */}
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.avatar && (
                      <span className="shrink-0 w-7 h-7 rounded-full overflow-hidden">
                        {item.avatar}
                      </span>
                    )}
                    <h3 className="text-sm font-semibold text-[#171717] truncate">
                      {item.title}
                    </h3>
                  </div>
                  {item.status && (
                    <StatusIndicator status={item.status} variant="compact" />
                  )}
                </div>

                {/* Date + Time + Attribution */}
                <div className="flex items-center gap-2 mt-1 text-xs text-[#65676B] flex-wrap">
                  <time dateTime={item.date}>{formatDate(item.date)}</time>
                  {item.time && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{item.time}</span>
                    </>
                  )}
                  {item.attributedTo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>by {item.attributedTo}</span>
                    </>
                  )}
                </div>

                {/* Description */}
                {item.description && (
                  <p className="mt-2 text-sm text-[#65676B] leading-relaxed">
                    {item.description}
                  </p>
                )}

                {/* Category */}
                {item.category && (
                  <div className="mt-2">
                    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[#F2F4F7] text-[#65676B] rounded">
                      {item.category}
                    </span>
                  </div>
                )}

                {/* Metadata */}
                {item.metadata && item.metadata.length > 0 && (
                  <dl className="mt-3 pt-3 border-t border-[#E4E6EB] grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {item.metadata.map((m) => (
                      <div key={m.label} className="flex justify-between gap-2">
                        <dt className="text-[#65676B]">{m.label}</dt>
                        <dd className="text-[#171717] font-medium text-right">{m.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}