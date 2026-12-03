import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";

// =============================================================================
// BUILDCORE SOLUTIONS — CourseCard
// Reusable course presentation card for BuildCore Academy.
// Supports discovery + enrolled-learner contexts. Server component —
// only <Progress> hydrates on the client. No data fetching inside.
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No invented data — every displayed value comes from `course`.
// =============================================================================

export type CourseLevel = "beginner" | "intermediate" | "advanced";
export type CourseFormat = "online" | "in-person" | "hybrid";
export type CourseStatus =
  | "draft"
  | "published"
  | "archived"
  | "enrolled"
  | "completed";

export interface CourseInstructor {
  name: string;
  avatarUrl?: string;
}

export interface CoursePrice {
  amount: number;
  currency: string;
}

export interface CourseRating {
  /** 0–5. Values outside are clamped by the renderer. */
  value: number;
  count: number;
}

export interface CourseCardData {
  id: string;
  title: string;
  href: string;
  thumbnailUrl?: string;
  /** Override for the thumbnail alt text. Defaults to "" (decorative). */
  thumbnailAlt?: string;
  description?: string;
  category?: string;
  instructor?: CourseInstructor;
  level?: CourseLevel;
  duration?: string;
  deliveryFormat?: CourseFormat;
  language?: string;
  price?: CoursePrice;
  rating?: CourseRating;
  enrolledStudents?: number;
  /** 0–100. Presence signals an enrolled-learner context. */
  progress?: number;
  status?: CourseStatus;
}

export interface CourseCardProps {
  course: CourseCardData;
  variant?: "standard" | "compact";
  /** Overrides the default CTA. Pass a client-composed button if needed. */
  action?: React.ReactNode;
  className?: string;
}

// =============================================================================
// Constants + helpers
// =============================================================================

const LEVEL_LABEL: Record<CourseLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const LEVEL_CLASS: Record<CourseLevel, string> = {
  beginner: "bg-green/10 text-green",
  intermediate: "bg-blue/10 text-blue",
  advanced: "bg-black text-white",
};

const FORMAT_LABEL: Record<CourseFormat, string> = {
  online: "Online",
  "in-person": "In-person",
  hybrid: "Hybrid",
};

function formatPrice(price: CoursePrice): string {
  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: price.currency,
      maximumFractionDigits: 0,
    }).format(price.amount);
  } catch {
    return `${price.currency} ${price.amount.toLocaleString("en-KE")}`;
  }
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function clampProgress(p: number): number {
  if (!Number.isFinite(p)) return 0;
  return Math.max(0, Math.min(100, p));
}

function clampRating(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(5, v));
}

// =============================================================================
// Sub-components
// =============================================================================

function Thumbnail({
  url,
  alt,
  aspect,
}: {
  url?: string;
  alt: string;
  aspect: "video" | "square";
}) {
  const aspectClass = aspect === "square" ? "aspect-square" : "aspect-video";
  if (url) {
    return (
      <div className={`${aspectClass} w-full overflow-hidden bg-grey-light`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div
      className={`${aspectClass} flex w-full items-center justify-center bg-grey-light`}
      aria-hidden="true"
    >
      <svg
        className="h-8 w-8 text-grey-medium/50"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5v-11Z" />
        <path d="M8 9h8M8 13h5" />
      </svg>
    </div>
  );
}

function CategoryBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-black">
      {label}
    </span>
  );
}

function LevelBadge({ level }: { level: CourseLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${LEVEL_CLASS[level]}`}
    >
      {LEVEL_LABEL[level]}
    </span>
  );
}

function RatingDisplay({ rating }: { rating: CourseRating }) {
  const value = clampRating(rating.value);
  const rounded = Math.round(value * 10) / 10;
  return (
    <span
      className="inline-flex items-center gap-1 text-[12px] text-grey-medium"
      aria-label={`Rated ${rounded} out of 5 from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}
    >
      <svg
        className="h-3.5 w-3.5 text-amber"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14l-5-4.87 6.91-1.01L12 2Z" />
      </svg>
      <span className="tabular-nums text-black">{rounded}</span>
      <span>({rating.count})</span>
    </span>
  );
}

function InstructorRow({ instructor }: { instructor: CourseInstructor }) {
  return (
    <div className="flex items-center gap-2">
      {instructor.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={instructor.avatarUrl}
          alt=""
          loading="lazy"
          className="h-6 w-6 rounded-full object-cover"
        />
      ) : (
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-grey-light text-[10px] font-semibold text-grey-medium"
          aria-hidden="true"
        >
          {getInitials(instructor.name)}
        </span>
      )}
      <span className="truncate text-[12px] text-grey-medium">
        {instructor.name}
      </span>
    </div>
  );
}

// =============================================================================
// Main
// =============================================================================

export function CourseCard({
  course,
  variant = "standard",
  action,
  className = "",
}: CourseCardProps) {
  const isEnrolled = course.progress !== undefined;
  const clampedProgress = isEnrolled ? clampProgress(course.progress ?? 0) : 0;
  const ctaLabel = isEnrolled ? "Continue learning" : "View course";

  const meta: string[] = [];
  if (course.duration) meta.push(course.duration);
  if (course.deliveryFormat) meta.push(FORMAT_LABEL[course.deliveryFormat]);
  if (course.language) meta.push(course.language);
  if (course.enrolledStudents !== undefined) {
    meta.push(
      `${course.enrolledStudents} ${
        course.enrolledStudents === 1 ? "student" : "students"
      }`
    );
  }

  const cta = action ?? (
    <Link
      href={course.href}
      className="inline-flex h-8 items-center rounded-[2px] bg-blue px-3 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#0557DB] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-white"
    >
      {ctaLabel}
    </Link>
  );

  const titleLinkClass =
    "line-clamp-2 font-semibold leading-snug text-black hover:underline hover:underline-offset-2 focus-visible:outline-2 focus-visible:outline-blue focus-visible:outline-offset-2";

  // ----- Compact variant -----
  if (variant === "compact") {
    return (
      <Card className={`overflow-hidden gap-0 p-0 ${className}`.trim()}>
        <div className="flex gap-3 p-3">
          <div className="w-20 shrink-0">
            <Thumbnail url={course.thumbnailUrl} alt="" aspect="square" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {(course.category || course.level) && (
              <div className="flex flex-wrap items-center gap-1">
                {course.category && <CategoryBadge label={course.category} />}
                {course.level && <LevelBadge level={course.level} />}
              </div>
            )}
            <Link href={course.href} className={`${titleLinkClass} text-[14px]`}>
              {course.title}
            </Link>
            {meta.length > 0 && (
              <p className="truncate text-[11px] text-grey-medium">
                {meta.join(" · ")}
              </p>
            )}
            {isEnrolled && (
              <div className="mt-1">
                <Progress
                  value={clampedProgress}
                  size="sm"
                  compact
                  aria-label={`${course.title} progress`}
                />
              </div>
            )}
          </div>
        </div>
      </Card>
    );
  }

  // ----- Standard variant -----
  return (
    <Card className={`overflow-hidden gap-0 p-0 ${className}`.trim()}>
      <Thumbnail
        url={course.thumbnailUrl}
        alt={course.thumbnailAlt ?? ""}
        aspect="video"
      />

      <div className="flex flex-1 flex-col gap-3 p-4">
        {(course.category || course.level) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {course.category && <CategoryBadge label={course.category} />}
            {course.level && <LevelBadge level={course.level} />}
          </div>
        )}

        <Link href={course.href} className={`${titleLinkClass} text-[15px]`}>
          {course.title}
        </Link>

        {course.description && (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-grey-medium">
            {course.description}
          </p>
        )}

        {course.instructor && <InstructorRow instructor={course.instructor} />}

        {meta.length > 0 && (
          <p className="text-[12px] text-grey-medium">{meta.join(" · ")}</p>
        )}

        {(course.rating || course.price) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {course.rating ? <RatingDisplay rating={course.rating} /> : <span />}
            {course.price && (
              <span className="text-[14px] font-semibold tabular-nums text-black">
                {formatPrice(course.price)}
              </span>
            )}
          </div>
        )}

        {isEnrolled && (
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-[12px] text-grey-medium">Progress</span>
              <span className="text-[12px] font-medium tabular-nums text-black">
                {Math.round(clampedProgress)}%
              </span>
            </div>
            <Progress
              value={clampedProgress}
              size="sm"
              compact
              aria-label={`${course.title} progress`}
            />
          </div>
        )}

        <div className="mt-auto pt-2">{cta}</div>
      </div>
    </Card>
  );
}