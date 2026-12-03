import React from "react";
import { Skeleton } from "./Skeleton";

// --- Types ---
type TrendDirection = "positive" | "negative" | "neutral";

type Trend = {
  direction: TrendDirection;
  /** The trend value (e.g., "+12%", "-3%") */
  value: string;
  /** Optional context (e.g., "compared with last month") */
  label?: string;
};

type StatCardProps = {
  /** Metric label */
  title: string;
  /** The primary value. Can be raw (number) or pre-formatted (string/JSX) */
  value: React.ReactNode;
  /** Optional supporting description */
  description?: string;
  /** Optional trend object */
  trend?: Trend;
  /** Optional icon displayed beside the title */
  icon?: React.ReactNode;
  /** Loading state — replaces value/description/trend with skeletons */
  loading?: boolean;
  /** Make the whole card clickable via a link */
  href?: string;
  /** Make the whole card clickable via a callback */
  onClick?: () => void;
  /** Custom CSS classes */
  className?: string;
};

// --- Trend config ---
const TREND_STYLES: Record<
  TrendDirection,
  { text: string; bg: string; arrow: string }
> = {
  positive: { text: "text-[#16A36A]", bg: "bg-[#16A36A]/10", arrow: "↑" },
  negative: { text: "text-[#D92D20]", bg: "bg-[#D92D20]/10", arrow: "↓" },
  neutral: { text: "text-[#65676B]", bg: "bg-[#F2F4F7]", arrow: "→" },
};

export function StatCard({
  title,
  value,
  description,
  trend,
  icon,
  loading = false,
  href,
  onClick,
  className = "",
}: StatCardProps) {
  const isInteractive = !!href || !!onClick;

  // --- Inner content (shared between interactive & static) ---
  const inner = (
    <>
      {/* Header: Title + Icon */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span
              className="flex items-center justify-center w-8 h-8 rounded-md bg-[#F2F4F7] text-[#0866FF] shrink-0"
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          <p className="text-sm font-medium text-[#65676B] truncate">{title}</p>
        </div>
      </div>

      {/* Value */}
      <div className="mt-3">
        {loading ? (
          <Skeleton variant="text" width="70%" height={32} />
        ) : (
          <p className="text-2xl md:text-3xl font-semibold text-[#171717] tabular-nums leading-tight">
            {value}
          </p>
        )}
      </div>

      {/* Description */}
      {description && (
        <div className="mt-1.5">
          {loading ? (
            <Skeleton variant="text" width="50%" height={14} />
          ) : (
            <p className="text-xs text-[#65676B]">{description}</p>
          )}
        </div>
      )}

      {/* Trend */}
      {trend && (
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          {loading ? (
            <Skeleton variant="rounded" width={90} height={22} />
          ) : (
            <>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold ${TREND_STYLES[trend.direction].bg} ${TREND_STYLES[trend.direction].text}`}
              >
                <span aria-hidden="true">{TREND_STYLES[trend.direction].arrow}</span>
                {trend.value}
              </span>
              {trend.label && (
                <span className="text-xs text-[#65676B]">{trend.label}</span>
              )}
            </>
          )}
        </div>
      )}
    </>
  );

  // --- Base card classes ---
  const baseClasses = `block p-4 md:p-5 bg-white border border-[#E4E6EB] rounded-xl transition-all duration-150 motion-reduce:transition-none ${className}`;

  // --- Interactive wrapper ---
  if (isInteractive) {
    const interactiveClasses = `${baseClasses} hover:border-[#0866FF] hover:shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2`;

    if (href) {
      return (
        <a href={href} className={interactiveClasses} aria-label={`${title}: ${typeof value === "string" || typeof value === "number" ? value : ""}`}>
          {inner}
        </a>
      );
    }

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick?.();
          }
        }}
        className={interactiveClasses}
      >
        {inner}
      </div>
    );
  }

  // --- Static card ---
  return <div className={baseClasses}>{inner}</div>;
}