import React from "react";
import Link from "next/link";
import { StatCard } from "@/components/ui/StatCard";
import { Progress } from "@/components/ui/Progress";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";

// --- Types ---
type TrendDirection = "positive" | "negative" | "neutral";

type Trend = {
  direction: TrendDirection;
  value: string;
  label?: string;
};

// Base widget props
type BaseWidgetProps = {
  id: string;
  title: string;
  description?: string;
  /** Optional period label (e.g., "Last 30 days", "This quarter") */
  periodLabel?: string;
  /** Optional "View all" link */
  viewAllHref?: string;
  className?: string;
};

// --- Metric widget (delegates to StatCard) ---
export type MetricWidgetConfig = BaseWidgetProps & {
  type: "metric";
  value: string | number;
  trend?: Trend;
  icon?: React.ReactNode;
  href?: string;
};

// --- Progress widget (delegates to Progress) ---
export type ProgressWidgetConfig = BaseWidgetProps & {
  type: "progress";
  value: number; // 0-100
  /** Optional label shown next to the progress bar (e.g., "12 / 20 completed") */
  progressLabel?: string;
};

// --- Sparkline widget (native SVG) ---
export type SparklineWidgetConfig = BaseWidgetProps & {
  type: "sparkline";
  /** Data points (values, oldest to newest) */
  data: number[];
  /** Current total displayed as the headline value */
  total: string | number;
  /** Trend direction + value */
  trend?: Trend;
  /** Optional label for the X axis (e.g., "last 12 weeks") */
  seriesLabel?: string;
};

// --- Bars widget (horizontal bar comparison) ---
export type BarsWidgetConfig = BaseWidgetProps & {
  type: "bars";
  items: { label: string; value: number; href?: string }[];
};

// --- Top N table widget ---
export type TopNTableWidgetConfig = BaseWidgetProps & {
  type: "top-n";
  items: {
    id: string;
    label: string;
    value: string | number;
    secondary?: string;
    href?: string;
  }[];
};

export type WidgetConfig =
  | MetricWidgetConfig
  | ProgressWidgetConfig
  | SparklineWidgetConfig
  | BarsWidgetConfig
  | TopNTableWidgetConfig;

type AnalyticsWidgetsProps = {
  widgets: WidgetConfig[];
  /** Column count for the grid */
  columns?: 1 | 2 | 3 | 4;
  /** Loading state (shows skeleton grid) */
  isLoading?: boolean;
  /** Error state */
  error?: string | null;
  /** Retry callback */
  onRetry?: () => void;
  /** Custom class */
  className?: string;
};

// --- Widget base wrapper (title + period label) ---
function WidgetShell({
  title,
  description,
  periodLabel,
  viewAllHref,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  periodLabel?: string;
  viewAllHref?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white border border-[#E4E6EB] rounded-xl p-4 md:p-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#171717] truncate">{title}</h3>
          {(description || periodLabel) && (
            <p className="text-xs text-[#65676B] mt-0.5">
              {description}
              {description && periodLabel && " · "}
              {periodLabel}
            </p>
          )}
        </div>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="text-xs font-medium text-[#0866FF] hover:underline shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded px-1"
          >
            View all
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

// --- Metric widget ---
export function MetricWidget({ config }: { config: MetricWidgetConfig }) {
  return (
    <StatCard
      title={config.title}
      value={config.value}
      description={config.description}
      trend={config.trend}
      icon={config.icon}
      href={config.href}
      className={config.className}
    />
  );
}

// --- Progress widget ---
export function ProgressWidget({ config }: { config: ProgressWidgetConfig }) {
  const safe = Math.max(0, Math.min(100, config.value));
  return (
    <WidgetShell
      title={config.title}
      description={config.description}
      periodLabel={config.periodLabel}
      viewAllHref={config.viewAllHref}
      className={config.className}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-2xl md:text-3xl font-semibold text-[#171717] tabular-nums">
          {Math.round(safe)}%
        </span>
        {config.progressLabel && (
          <span className="text-xs text-[#65676B]">{config.progressLabel}</span>
        )}
      </div>
      <Progress value={safe} />
    </WidgetShell>
  );
}

// --- Sparkline widget (native SVG) ---
export function SparklineWidget({ config }: { config: SparklineWidgetConfig }) {
  const { data, total, trend } = config;

  if (!data || data.length < 2) {
    return (
      <WidgetShell
        title={config.title}
        description={config.description}
        periodLabel={config.periodLabel}
        viewAllHref={config.viewAllHref}
        className={config.className}
      >
        <EmptyState variant="compact" title="Not enough data" description="At least two data points are needed." />
      </WidgetShell>
    );
  }

  const width = 240;
  const height = 60;
  const padding = 4;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = (width - padding * 2) / (data.length - 1);

  const points = data
    .map((v, i) => {
      const x = padding + i * stepX;
      const y = height - padding - ((v - min) / range) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(" ");

  const areaPoints = `${padding},${height - padding} ${points} ${width - padding},${height - padding}`;

  // --- ARIA summary ---
  const trendText = trend
    ? `, ${trend.direction === "positive" ? "trending up" : trend.direction === "negative" ? "trending down" : "trending flat"} by ${trend.value}`
    : "";
  const ariaLabel = `${config.title}: ${total}${config.periodLabel ? ` over ${config.periodLabel}` : ""}${trendText}`;

  return (
    <WidgetShell
      title={config.title}
      description={config.description}
      periodLabel={config.periodLabel}
      viewAllHref={config.viewAllHref}
      className={config.className}
    >
      <div className="flex items-baseline gap-2 mb-1">
        <span className="text-2xl md:text-3xl font-semibold text-[#171717] tabular-nums">
          {total}
        </span>
        {trend && (
          <span
            className={`text-xs font-semibold ${
              trend.direction === "positive"
                ? "text-[#16A36A]"
                : trend.direction === "negative"
                ? "text-[#D92D20]"
                : "text-[#65676B]"
            }`}
          >
            {trend.direction === "positive" ? "↑" : trend.direction === "negative" ? "↓" : "→"} {trend.value}
          </span>
        )}
      </div>

      <div role="img" aria-label={ariaLabel} className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-16"
          preserveAspectRatio="none"
        >
          {/* Area fill */}
          <polygon
            points={areaPoints}
            fill="#0866FF"
            fillOpacity="0.08"
          />
          {/* Line */}
          <polyline
            points={points}
            fill="none"
            stroke="#0866FF"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {config.seriesLabel && (
        <p className="text-[10px] text-[#65676B] text-right mt-1">
          {config.seriesLabel}
        </p>
      )}
    </WidgetShell>
  );
}

// --- Bars widget ---
export function BarsWidget({ config }: { config: BarsWidgetConfig }) {
  const { items } = config;
  const maxValue = Math.max(...items.map((i) => i.value), 1);

  if (items.length === 0) {
    return (
      <WidgetShell
        title={config.title}
        description={config.description}
        periodLabel={config.periodLabel}
        viewAllHref={config.viewAllHref}
        className={config.className}
      >
        <EmptyState variant="compact" title="No data" description="No items to display." />
      </WidgetShell>
    );
  }

  return (
    <WidgetShell
      title={config.title}
      description={config.description}
      periodLabel={config.periodLabel}
      viewAllHref={config.viewAllHref}
      className={config.className}
    >
      <ul className="space-y-2.5">
        {items.map((item) => {
          const percent = (item.value / maxValue) * 100;
          const content = (
            <>
              <div className="flex items-center justify-between mb-1 text-xs">
                <span className="text-[#171717] font-medium truncate">{item.label}</span>
                <span className="text-[#65676B] tabular-nums shrink-0 ml-2">
                  {item.value.toLocaleString()}
                </span>
              </div>
              <div className="h-1.5 bg-[#F2F4F7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0866FF] rounded-full transition-all motion-reduce:transition-none"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </>
          );

          return (
            <li key={item.label}>
              {item.href ? (
                <Link
                  href={item.href}
                  className="block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 p-1 -m-1 hover:opacity-80 transition-opacity"
                >
                  {content}
                </Link>
              ) : (
                <div className="p-1 -m-1">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </WidgetShell>
  );
}

// --- Top N table widget ---
export function TopNTableWidget({ config }: { config: TopNTableWidgetConfig }) {
  const { items } = config;

  if (items.length === 0) {
    return (
      <WidgetShell
        title={config.title}
        description={config.description}
        periodLabel={config.periodLabel}
        viewAllHref={config.viewAllHref}
        className={config.className}
      >
        <EmptyState variant="compact" title="No data" description="No items to display." />
      </WidgetShell>
    );
  }

  return (
    <WidgetShell
      title={config.title}
      description={config.description}
      periodLabel={config.periodLabel}
      viewAllHref={config.viewAllHref}
      className={config.className}
    >
      <ol className="divide-y divide-[#E4E6EB]">
        {items.map((item, index) => {
          const content = (
            <div className="flex items-center gap-3 py-2">
              <span className="shrink-0 w-5 h-5 flex items-center justify-center text-xs font-semibold text-[#65676B] bg-[#F2F4F7] rounded">
                {index + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#171717] truncate">{item.label}</p>
                {item.secondary && (
                  <p className="text-xs text-[#65676B] truncate">{item.secondary}</p>
                )}
              </div>
              <span className="shrink-0 text-sm font-semibold text-[#171717] tabular-nums">
                {typeof item.value === "number" ? item.value.toLocaleString() : item.value}
              </span>
            </div>
          );

          return (
            <li key={item.id}>
              {item.href ? (
                <Link
                  href={item.href}
                  className="block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 hover:bg-[#F2F4F7] transition-colors px-1 -mx-1"
                >
                  {content}
                </Link>
              ) : (
                <div className="px-1 -mx-1">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </WidgetShell>
  );
}

// --- Grid column config ---
const COLUMNS_MAP: Record<1 | 2 | 3 | 4, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
};

// --- Main container ---
export function AnalyticsWidgets({
  widgets,
  columns = 3,
  isLoading = false,
  error,
  onRetry,
  className = "",
}: AnalyticsWidgetsProps) {
  if (error) {
    return (
      <div className={`w-full ${className}`}>
        <ErrorState
          title="Unable to load analytics"
          description={error}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={`w-full ${className}`}>
        <LoadingState message="Loading analytics..." />
      </div>
    );
  }

  if (!widgets || widgets.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        <EmptyState
          bordered
          title="No analytics available"
          description="Data will appear here as activity is recorded."
        />
      </div>
    );
  }

  const renderWidget = (widget: WidgetConfig) => {
    switch (widget.type) {
      case "metric":
        return <MetricWidget key={widget.id} config={widget} />;
      case "progress":
        return <ProgressWidget key={widget.id} config={widget} />;
      case "sparkline":
        return <SparklineWidget key={widget.id} config={widget} />;
      case "bars":
        return <BarsWidget key={widget.id} config={widget} />;
      case "top-n":
        return <TopNTableWidget key={widget.id} config={widget} />;
      default:
        return null;
    }
  };

  return (
    <div className={`w-full ${className}`}>
      <div className={`grid ${COLUMNS_MAP[columns]} gap-3 md:gap-4`}>
        {widgets.map(renderWidget)}
      </div>
    </div>
  );
}