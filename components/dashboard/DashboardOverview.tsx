import React from "react";
import Link from "next/link";
import { StatCard } from "@/components/ui/StatCard";
import { Progress } from "@/components/ui/Progress";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";

function AdaptiveLink({
  href,
  className,
  children,
}: {
  href?: string;
  className: string;
  children: React.ReactNode;
}) {
  return href ? (
    <Link href={href} className={className}>{children}</Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

// --- Types ---
export type OverviewUser = {
  name: string;
  roleLabel?: string;
  avatarUrl?: string;
};

export type OverviewStat = {
  id: string;
  title: string;
  value: string | number;
  description?: string;
  icon?: React.ReactNode;
  trend?: {
    direction: "positive" | "negative" | "neutral";
    value: string;
    label?: string;
  };
  href?: string;
};

export type PendingTask = {
  id: string;
  title: string;
  description?: string;
  urgency?: "low" | "medium" | "high";
  href?: string;
  actionLabel?: string;
};

export type ActivityItem = {
  id: string;
  title: string;
  description?: string;
  timestamp: string;
  href?: string;
};

export type Announcement = {
  id: string;
  title: string;
  body?: string;
  variant?: "info" | "success" | "warning";
  href?: string;
};

export type ProgressItem = {
  id: string;
  label: string;
  value: number; // 0-100
  description?: string;
  href?: string;
};

export type QuickAction = {
  id: string;
  label: string;
  description?: string;
  href: string;
  icon?: React.ReactNode;
};

export type CustomSection = {
  id: string;
  title: string;
  content: React.ReactNode;
};

type DashboardOverviewProps = {
  /** Greeting configuration */
  welcome?: {
    message?: string;
    subtitle?: string;
    user?: OverviewUser;
  };
  /** Summary statistics */
  stats?: OverviewStat[];
  /** Pending tasks */
  pendingTasks?: PendingTask[];
  /** Recent activity feed */
  recentActivity?: ActivityItem[];
  /** Announcements */
  announcements?: Announcement[];
  /** Progress items (projects, courses, etc.) */
  progressItems?: ProgressItem[];
  /** Quick action cards */
  quickActions?: QuickAction[];
  /** Custom dashboard sections */
  customSections?: CustomSection[];
  /** Loading state — renders skeletons in place of the content */
  isLoading?: boolean;
  /** Error state (message shown, parent should pass onRetry) */
  error?: string | null;
  /** Retry handler for error state */
  onRetry?: () => void;
  /** Custom class */
  className?: string;
};

// --- Urgency config ---
const URGENCY_STYLES: Record<NonNullable<PendingTask["urgency"]>, string> = {
  low: "bg-[#F2F4F7] text-[#65676B]",
  medium: "bg-[#E6A23C]/10 text-[#B45309]",
  high: "bg-[#D92D20]/10 text-[#D92D20]",
};

// --- Announcement variant config ---
const ANNOUNCEMENT_STYLES: Record<NonNullable<Announcement["variant"]>, string> = {
  info: "border-l-[#0866FF] bg-[#0866FF]/5",
  success: "border-l-[#16A36A] bg-[#16A36A]/5",
  warning: "border-l-[#E6A23C] bg-[#E6A23C]/5",
};

// --- Section wrapper ---
function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8 last:mb-0">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-[#171717]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// --- Skeleton section ---
function SkeletonSection() {
  return (
    <div className="mb-6">
      <div className="h-5 w-32 bg-[#F2F4F7] rounded animate-pulse mb-3 motion-reduce:animate-none" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 bg-[#F2F4F7] rounded-xl animate-pulse motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

export function DashboardOverview({
  welcome,
  stats,
  pendingTasks,
  recentActivity,
  announcements,
  progressItems,
  quickActions,
  customSections,
  isLoading = false,
  error,
  onRetry,
  className = "",
}: DashboardOverviewProps) {
  // --- Error state ---
  if (error) {
    return (
      <div className={`w-full ${className}`}>
        <ErrorState
          title="Unable to load your dashboard"
          description={error}
          onRetry={onRetry}
          onSecondaryAction={
            typeof window !== "undefined" ? () => window.location.reload() : undefined
          }
          secondaryLabel="Refresh page"
        />
      </div>
    );
  }

  // --- Loading state ---
  if (isLoading) {
    return (
      <div className={`w-full ${className}`}>
        <SkeletonSection />
        <SkeletonSection />
        <SkeletonSection />
      </div>
    );
  }

  const hasAnyContent =
    welcome ||
    (stats && stats.length > 0) ||
    (pendingTasks && pendingTasks.length > 0) ||
    (recentActivity && recentActivity.length > 0) ||
    (announcements && announcements.length > 0) ||
    (progressItems && progressItems.length > 0) ||
    (quickActions && quickActions.length > 0) ||
    (customSections && customSections.length > 0);

  // --- Empty state (nothing at all to show) ---
  if (!hasAnyContent) {
    return (
      <div className={`w-full ${className}`}>
        <EmptyState
          bordered
          title="Your dashboard is ready"
          description="As you start using BuildCore, your activity will appear here."
        />
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`}>
      {/* Welcome */}
      {welcome && (
        <div className="mb-6">
          <div className="flex items-center gap-3">
            {welcome.user?.avatarUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={welcome.user.avatarUrl}
                alt={welcome.user.name}
                className="w-12 h-12 rounded-full object-cover border border-[#E4E6EB]"
              />
            )}
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-[#171717]">
                {welcome.message || `Welcome${welcome.user ? `, ${welcome.user.name}` : ""}`}
              </h1>
              {(welcome.subtitle || welcome.user?.roleLabel) && (
                <p className="text-sm text-[#65676B] mt-0.5">
                  {welcome.subtitle || welcome.user?.roleLabel}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Announcements */}
      {announcements && announcements.length > 0 && (
        <div className="space-y-2 mb-8">
          {announcements.map((a) => {
            return (
              <AdaptiveLink
                key={a.id}
                href={a.href}
                className={`block border-l-4 rounded-md p-3 md:p-4 ${ANNOUNCEMENT_STYLES[a.variant || "info"]} ${
                  a.href ? "hover:opacity-90 transition-opacity" : ""
                }`}
              >
                <p className="text-sm font-semibold text-[#171717]">{a.title}</p>
                {a.body && <p className="text-sm text-[#65676B] mt-1">{a.body}</p>}
              </AdaptiveLink>
            );
          })}
        </div>
      )}

      {/* Stats */}
      {stats && stats.length > 0 && (
        <Section title="Overview">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {stats.map((stat) => (
              <StatCard
                key={stat.id}
                title={stat.title}
                value={stat.value}
                description={stat.description}
                trend={stat.trend}
                icon={stat.icon}
                href={stat.href}
              />
            ))}
          </div>
        </Section>
      )}

      {/* Pending tasks */}
      {pendingTasks && pendingTasks.length > 0 && (
        <Section title="Pending tasks">
          <div className="bg-white border border-[#E4E6EB] rounded-lg divide-y divide-[#E4E6EB]">
            {pendingTasks.map((task) => {
              return (
                <AdaptiveLink
                  key={task.id}
                  href={task.href}
                  className={`flex items-center gap-3 p-3 md:p-4 ${
                    task.href ? "hover:bg-[#F2F4F7] transition-colors" : ""
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-[#171717]">{task.title}</p>
                      {task.urgency && (
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${URGENCY_STYLES[task.urgency]}`}>
                          {task.urgency}
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p className="text-xs text-[#65676B] mt-0.5 line-clamp-2">{task.description}</p>
                    )}
                  </div>
                  {task.actionLabel && (
                    <span className="text-xs font-medium text-[#0866FF] shrink-0">
                      {task.actionLabel}
                    </span>
                  )}
                </AdaptiveLink>
              );
            })}
          </div>
        </Section>
      )}

      {/* Progress items */}
      {progressItems && progressItems.length > 0 && (
        <Section title="Progress">
          <div className="bg-white border border-[#E4E6EB] rounded-lg p-4 md:p-5 space-y-4">
            {progressItems.map((item) => {
              return (
                <AdaptiveLink
                  key={item.id}
                  href={item.href}
                  className={`block ${item.href ? "hover:opacity-90 transition-opacity" : ""}`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-sm font-medium text-[#171717] truncate">{item.label}</p>
                    <span className="text-xs font-semibold text-[#65676B] shrink-0 ml-2 tabular-nums">
                      {Math.round(item.value)}%
                    </span>
                  </div>
                  <Progress value={item.value} />
                  {item.description && (
                    <p className="text-xs text-[#65676B] mt-1">{item.description}</p>
                  )}
                </AdaptiveLink>
              );
            })}
          </div>
        </Section>
      )}

      {/* Recent activity */}
      {recentActivity && recentActivity.length > 0 && (
        <Section title="Recent activity">
          <div className="bg-white border border-[#E4E6EB] rounded-lg divide-y divide-[#E4E6EB]">
            {recentActivity.map((item) => {
              return (
                <AdaptiveLink
                  key={item.id}
                  href={item.href}
                  className={`block p-3 md:p-4 ${
                    item.href ? "hover:bg-[#F2F4F7] transition-colors" : ""
                  }`}
                >
                  <p className="text-sm font-medium text-[#171717]">{item.title}</p>
                  {item.description && (
                    <p className="text-xs text-[#65676B] mt-0.5">{item.description}</p>
                  )}
                  <p className="text-[10px] text-[#65676B] mt-1 uppercase tracking-wider">{item.timestamp}</p>
                </AdaptiveLink>
              );
            })}
          </div>
        </Section>
      )}

      {/* Quick actions */}
      {quickActions && quickActions.length > 0 && (
        <Section title="Quick actions">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {quickActions.map((action) => (
              <Link
                key={action.id}
                href={action.href}
                className="group flex items-start gap-3 p-4 bg-white border border-[#E4E6EB] rounded-lg hover:border-[#0866FF] hover:shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
              >
                {action.icon && (
                  <div className="shrink-0 w-9 h-9 rounded-md bg-[#F2F4F7] group-hover:bg-[#0866FF]/10 flex items-center justify-center text-[#0866FF] transition-colors">
                    {action.icon}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#171717]">{action.label}</p>
                  {action.description && (
                    <p className="text-xs text-[#65676B] mt-0.5 line-clamp-2">{action.description}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {/* Custom sections */}
      {customSections && customSections.length > 0 &&
        customSections.map((section) => (
          <Section key={section.id} title={section.title}>
            {section.content}
          </Section>
        ))}
    </div>
  );
}