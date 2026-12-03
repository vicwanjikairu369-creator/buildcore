import React from "react";
import Link from "next/link";
import Image from "next/image";
import { StatusIndicator, StatusVariant } from "@/components/ui/StatusIndicator";
import { Progress } from "@/components/ui/Progress";

// --- Types ---
export type ProjectStatus =
  | "planning"
  | "pending"
  | "in-progress"
  | "on-hold"
  | "completed"
  | "cancelled";

export type ProjectCategory =
  | "engineering"
  | "architecture"
  | "construction"
  | "consultancy"
  | "infrastructure"
  | "renovation"
  | "other";

export type ProjectTeamMember = {
  id: string;
  name: string;
  role?: string;
  avatarUrl?: string;
};

export type ProjectBudget = {
  amount: number;
  currency: string;
  /** Optional label override (e.g., "Est. budget" or "Contract value") */
  label?: string;
};

export type ProjectCardData = {
  id: string;
  title: string;
  description?: string;
  /** Category for visual icon + badge */
  category: ProjectCategory;
  /** Override category display label (e.g., "Residential Building" instead of "Construction") */
  categoryLabel?: string;
  /** Primary hero image URL */
  imageUrl?: string;
  /** Additional preview thumbnails (shown as a small strip) */
  additionalImages?: string[];
  /** Location (city, country) */
  location?: string;
  /** Project status */
  status: ProjectStatus;
  /** Completion percentage (0-100). Only supply when genuinely tracked. */
  progress?: number;
  /** Start date (ISO) */
  startDate?: string;
  /** Expected completion date (ISO) */
  expectedCompletionDate?: string;
  /** Actual completion date (ISO) — shown only for completed projects */
  completedDate?: string;
  /** Budget — only shown if `showBudget` is also true */
  budget?: ProjectBudget;
  /** Show budget line (must be explicitly authorised) */
  showBudget?: boolean;
  /** Assigned team members (shown as an avatar stack) */
  team?: ProjectTeamMember[];
  /** Owner or organisation name (shown in compact variant) */
  ownerName?: string;
  /** Link to project detail page */
  href: string;
};

type ProjectCardProps = {
  project: ProjectCardData;
  /** Display variant */
  variant?: "standard" | "compact";
  /** Featured presentation (adds accent border, taller hero) */
  featured?: boolean;
  /** Custom class */
  className?: string;
};

// --- Category → icon + label ---
const CATEGORY_CONFIG: Record<
  ProjectCategory,
  { label: string; icon: React.ReactNode }
> = {
  engineering: {
    label: "Engineering",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437L1.5 15.75l3 3 4.5-6" />
      </svg>
    ),
  },
  architecture: {
    label: "Architecture",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 21V8l9-5 9 5v13M3 21h18M9 21v-6a3 3 0 016 0v6M9 11h6" />
      </svg>
    ),
  },
  construction: {
    label: "Construction",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01" />
      </svg>
    ),
  },
  consultancy: {
    label: "Consultancy",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  infrastructure: {
    label: "Infrastructure",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V8m14 13V8M3 8h18M7 4v4m10-4v4" />
      </svg>
    ),
  },
  renovation: {
    label: "Renovation",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 4a1 1 0 011 1v3a1 1 0 01-1 1H8a1 1 0 01-1-1V5a1 1 0 011-1h3zM3 21l6-6m12 6l-6-6M3 3l18 18" />
      </svg>
    ),
  },
  other: {
    label: "Project",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
};

// --- Status mapping: ProjectStatus → StatusIndicator status ---
const STATUS_MAP: Record<ProjectStatus, { variant: StatusVariant; label: string }> = {
  planning: { variant: "draft", label: "Planning" },
  pending: { variant: "pending", label: "Pending" },
  "in-progress": { variant: "in-progress", label: "In Progress" },
  "on-hold": { variant: "under-review", label: "On Hold" },
  completed: { variant: "completed", label: "Completed" },
  cancelled: { variant: "cancelled", label: "Cancelled" },
};

// --- Date formatting ---
const formatDate = (iso?: string): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

// --- Category placeholder (when no image) ---
function CategoryPlaceholder({ category }: { category: ProjectCategory }) {
  const config = CATEGORY_CONFIG[category];
  return (
    <div className="w-full h-full flex items-center justify-center bg-[#F2F4F7] text-[#65676B]">
      {config.icon}
    </div>
  );
}

// --- Avatar stack for team ---
function TeamStack({ team }: { team: ProjectTeamMember[] }) {
  if (!team || team.length === 0) return null;
  const visible = team.slice(0, 3);
  const remaining = team.length - visible.length;
  const label = team.map((m) => `${m.name}${m.role ? ` (${m.role})` : ""}`).join(", ");

  return (
    <div className="flex items-center" aria-label={`Team: ${label}`} role="img">
      <div className="flex -space-x-2">
        {visible.map((member) => (
          <span
            key={member.id}
            className="w-6 h-6 rounded-full border-2 border-white bg-[#0866FF] text-white text-[9px] font-semibold flex items-center justify-center overflow-hidden"
            aria-hidden="true"
            title={member.name}
          >
            {member.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={member.avatarUrl}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              member.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()
            )}
          </span>
        ))}
        {remaining > 0 && (
          <span
            className="w-6 h-6 rounded-full border-2 border-white bg-[#F2F4F7] text-[#65676B] text-[9px] font-semibold flex items-center justify-center"
            aria-hidden="true"
          >
            +{remaining}
          </span>
        )}
      </div>
    </div>
  );
}

// --- Category + status badges ---
function CategoryBadge({ category, customLabel }: { category: ProjectCategory; customLabel?: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-[#F2F4F7] text-[#65676B] uppercase tracking-wider">
      {customLabel || CATEGORY_CONFIG[category].label}
    </span>
  );
}

function StatusBadge({ status }: { status: ProjectStatus }) {
  const { variant, label } = STATUS_MAP[status];
  return <StatusIndicator status={variant} label={label} variant="compact" />;
}

// --- Compact variant (list row) ---
function CompactCard({ project, featured }: { project: ProjectCardData; featured?: boolean }) {
  const { id, title, category, categoryLabel, imageUrl, location, status, progress, href } = project;
  const completedLabel = formatDate(project.completedDate);
  const showProgress = progress !== undefined && status !== "completed" && status !== "cancelled";

  return (
    <article
      className={`flex items-center gap-3 p-3 bg-white border rounded-lg transition-colors ${
        featured ? "border-[#0866FF]/30 ring-1 ring-[#0866FF]/10" : "border-[#E4E6EB] hover:border-[#0866FF]"
      }`}
    >
      {/* Thumbnail */}
      <Link
        href={href}
        className="shrink-0 w-16 h-16 rounded-md overflow-hidden bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
      >
        {imageUrl ? (
          <div className="relative w-full h-full">
            <Image src={imageUrl} alt={title} fill sizes="64px" className="object-cover" />
          </div>
        ) : (
          <CategoryPlaceholder category={category} />
        )}
      </Link>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <Link
            href={href}
            className="text-sm font-semibold text-[#171717] hover:text-[#0866FF] truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            {title}
          </Link>
          <StatusBadge status={status} />
        </div>

        <div className="flex items-center gap-2 flex-wrap text-[10px] text-[#65676B] mt-1">
          <CategoryBadge category={category} customLabel={categoryLabel} />
          {location && (
            <>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-0.5">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {location}
              </span>
            </>
          )}
          {completedLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>Completed {completedLabel}</span>
            </>
          )}
        </div>

        {showProgress && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1">
              <Progress value={progress} />
            </div>
            <span className="text-[10px] font-semibold text-[#65676B] tabular-nums shrink-0 w-8 text-right">
              {Math.round(progress)}%
            </span>
          </div>
        )}
      </div>

      {/* View link */}
      <Link
        href={href}
        className="shrink-0 px-2.5 py-1 text-xs font-medium text-[#171717] bg-[#F2F4F7] rounded hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
      >
        View
      </Link>
    </article>
  );
}

// --- Standard variant (grid card) ---
function StandardCard({ project, featured }: { project: ProjectCardData; featured?: boolean }) {
  const {
    title, category, categoryLabel, description, imageUrl, additionalImages,
    location, status, progress, startDate, expectedCompletionDate, completedDate,
    budget, showBudget, team, href,
  } = project;

  const startLabel = formatDate(startDate);
  const expectedLabel = formatDate(expectedCompletionDate);
  const completedLabel = formatDate(completedDate);
  const isCompleted = status === "completed";
  const isCancelled = status === "cancelled";
  const showProgress = progress !== undefined && !isCompleted && !isCancelled;

  return (
    <article
      className={`flex flex-col h-full bg-white border rounded-xl overflow-hidden transition-all ${
        featured
          ? "border-[#0866FF]/30 ring-1 ring-[#0866FF]/10 shadow-sm"
          : "border-[#E4E6EB] hover:border-[#0866FF] hover:shadow-sm"
      }`}
    >
      {/* Hero image */}
      <Link
        href={href}
        className={`relative block w-full overflow-hidden bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0866FF] ${
          featured ? "aspect-[16/9]" : "aspect-[4/3]"
        }`}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        ) : (
          <CategoryPlaceholder category={category} />
        )}

        {/* Overlay badges */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
          <CategoryBadge category={category} customLabel={categoryLabel} />
          <StatusBadge status={status} />
        </div>

        {featured && (
          <div className="absolute bottom-3 right-3 px-2 py-1 bg-[#0866FF] text-white text-[10px] font-semibold rounded">
            Featured
          </div>
        )}
      </Link>

      {/* Content */}
      <div className="flex-1 flex flex-col p-4 md:p-5">
        <Link
          href={href}
          className="text-base font-semibold text-[#171717] hover:text-[#0866FF] transition-colors line-clamp-2 mb-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
        >
          {title}
        </Link>

        {description && (
          <p className="text-sm text-[#65676B] line-clamp-2 mb-3">{description}</p>
        )}

        {/* Location + dates */}
        <div className="flex items-center gap-2 flex-wrap text-xs text-[#65676B] mb-3">
          {location && (
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {location}
            </span>
          )}
          {(startLabel || expectedLabel || completedLabel) && (
            <>
              {location && <span aria-hidden="true">·</span>}
              <span>
                {completedLabel ? (
                  <>Completed {completedLabel}</>
                ) : startLabel && expectedLabel ? (
                  <>{startLabel} → {expectedLabel}</>
                ) : startLabel ? (
                  <>Starts {startLabel}</>
                ) : expectedLabel ? (
                  <>Due {expectedLabel}</>
                ) : null}
              </span>
            </>
          )}
        </div>

        {/* Progress */}
        {showProgress && (
          <div className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-medium text-[#65676B] uppercase tracking-wider">Progress</span>
              <span className="text-xs font-semibold text-[#171717] tabular-nums">
                {Math.round(progress)}%
              </span>
            </div>
            <Progress value={progress} />
          </div>
        )}

        {/* Budget */}
        {showBudget && budget && (
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-[10px] font-medium text-[#65676B] uppercase tracking-wider">
              {budget.label || "Budget"}
            </span>
            <span className="text-sm font-semibold text-[#171717] tabular-nums">
              {budget.currency} {budget.amount.toLocaleString()}
            </span>
          </div>
        )}

        {/* Additional images strip */}
        {additionalImages && additionalImages.length > 0 && (
          <div className="flex gap-1 mb-3">
            {additionalImages.slice(0, 4).map((img, i) => (
              <div key={i} className="relative w-10 h-10 rounded overflow-hidden border border-[#E4E6EB] bg-[#F2F4F7]">
                <Image src={img} alt="" fill sizes="40px" className="object-cover" />
              </div>
            ))}
            {additionalImages.length > 4 && (
              <div className="w-10 h-10 rounded border border-[#E4E6EB] bg-[#F2F4F7] flex items-center justify-center text-[10px] font-semibold text-[#65676B]">
                +{additionalImages.length - 4}
              </div>
            )}
          </div>
        )}

        {/* Footer: team + view */}
        <div className="mt-auto pt-3 border-t border-[#E4E6EB] flex items-center justify-between gap-2">
          {team && team.length > 0 ? <TeamStack team={team} /> : <span />}
          <Link
            href={href}
            className="px-3 py-1.5 text-sm font-medium text-white bg-[#0866FF] rounded-md hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1"
          >
            View Project
          </Link>
        </div>
      </div>
    </article>
  );
}

// --- Main component ---
export function ProjectCard({
  project,
  variant = "standard",
  featured = false,
  className = "",
}: ProjectCardProps) {
  return (
    <div className={className}>
      {variant === "compact" ? (
        <CompactCard project={project} featured={featured} />
      ) : (
        <StandardCard project={project} featured={featured} />
      )}
    </div>
  );
}