import React from "react";

// --- Types ---
type RatingSize = "sm" | "md" | "lg";

type RatingProps = {
  /** Current rating (0 to max). Use null for "not yet rated" — different from 0 stars. */
  value: number | null | undefined;
  /** Maximum rating (default: 5) */
  max?: number;
  /** Optional review count */
  reviewCount?: number;
  /** Size of stars */
  size?: RatingSize;
  /** Show numeric value next to stars */
  showValue?: boolean;
  /** Compact mode — smaller, no value/review text */
  compact?: boolean;
  /**
   * Interactive mode callback. When provided, stars become selectable.
   * When omitted, the component is read-only.
   */
  onChange?: (value: number) => void;
  /** Accessible label override (used in read-only mode) */
  ariaLabel?: string;
  /** Custom class */
  className?: string;
};

// --- Size Config ---
const SIZE_MAP: Record<RatingSize, { star: string; text: string; gap: string }> = {
  sm: { star: "w-3.5 h-3.5", text: "text-xs", gap: "gap-0.5" },
  md: { star: "w-4 h-4", text: "text-sm", gap: "gap-0.5" },
  lg: { star: "w-5 h-5", text: "text-base", gap: "gap-1" },
};

// --- Star SVG (single path, reusable) ---
const StarPath = "M11.48 3.5a.562.562 0 011.04 0l2.125 5.11a.562.562 0 00.475.345l5.518.442c.5.04.7.667.32.994l-4.2 3.598a.562.562 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.2-3.598c-.38-.327-.18-.953.32-.994l5.518-.442a.562.562 0 00.475-.345L11.48 3.5z";

/** Single star — either filled, empty, or partially filled */
function Star({
  fill, // 0 to 1
  size,
  interactive,
  hovered,
}: {
  fill: number;
  size: string;
  interactive?: boolean;
  hovered?: boolean;
}) {
  const clampedFill = Math.max(0, Math.min(1, fill));
  const percent = clampedFill * 100;

  return (
    <span className={`relative inline-block ${size}`} aria-hidden="true">
      {/* Empty star (background) */}
      <svg
        className={`absolute inset-0 w-full h-full ${interactive && hovered ? "text-[#0866FF]" : "text-[#E4E6EB]"} transition-colors`}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d={StarPath} />
      </svg>

      {/* Filled star (clipped to fill percentage) */}
      {clampedFill > 0 && (
        <span
          className="absolute inset-0 overflow-hidden"
          style={{ width: `${percent}%` }}
        >
          <svg
            className={`w-full h-full text-[#0866FF] ${size}`}
            viewBox="0 0 24 24"
            fill="currentColor"
            style={{ width: size === "w-3.5 h-3.5" ? "0.875rem" : size === "w-4 h-4" ? "1rem" : "1.25rem", height: "100%" }}
          >
            <path d={StarPath} />
          </svg>
        </span>
      )}
    </span>
  );
}

// --- Main Component ---
export function Rating({
  value,
  max = 5,
  reviewCount,
  size = "md",
  showValue = false,
  compact = false,
  onChange,
  ariaLabel,
  className = "",
}: RatingProps) {
  const sizeConfig = SIZE_MAP[size];

  // --- Handle missing/invalid rating ---
  const isUnrated = value === null || value === undefined || isNaN(value);
  const numericValue = isUnrated ? 0 : Math.max(0, Math.min(max, value));

  // --- Interactive mode state handling ---
  const isInteractive = !!onChange;

  // --- Shared label ---
  const computedLabel =
    ariaLabel ||
    (isUnrated
      ? "No rating yet"
      : `${numericValue.toFixed(1)} out of ${max} stars${
          reviewCount !== undefined ? `, ${reviewCount} review${reviewCount === 1 ? "" : "s"}` : ""
        }`);

  // --- Read-only mode ---
  if (!isInteractive) {
    return (
      <div
        role="img"
        aria-label={computedLabel}
        className={`inline-flex items-center ${sizeConfig.gap} ${className}`}
      >
        <div className={`flex items-center ${sizeConfig.gap}`}>
          {Array.from({ length: max }).map((_, index) => {
            const fill = Math.max(0, Math.min(1, numericValue - index));
            return <Star key={index} fill={fill} size={sizeConfig.star} />;
          })}
        </div>

        {!compact && (showValue || reviewCount !== undefined) && (
          <span className={`ml-1.5 ${sizeConfig.text} text-[#65676B] tabular-nums`}>
            {!isUnrated && showValue && (
              <span className="font-semibold text-[#171717]">{numericValue.toFixed(1)}</span>
            )}
            {!isUnrated && showValue && reviewCount !== undefined && (
              <span className="mx-1" aria-hidden="true">·</span>
            )}
            {reviewCount !== undefined && (
              <span>({reviewCount})</span>
            )}
          </span>
        )}

        {isUnrated && !compact && (
          <span className={`ml-1.5 ${sizeConfig.text} text-[#65676B] italic`}>
            Not rated
          </span>
        )}
      </div>
    );
  }

  // --- Interactive mode ---
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel || "Rating"}
      className={`inline-flex items-center ${sizeConfig.gap} ${className}`}
    >
      {Array.from({ length: max }).map((_, index) => {
        const starValue = index + 1;
        const isChecked = numericValue >= starValue;
        const isHalf = numericValue > index && numericValue < starValue;
        const fill = isChecked ? 1 : isHalf ? numericValue - index : 0;

        return (
          <button
            key={index}
            type="button"
            role="radio"
            aria-checked={isChecked}
            aria-label={`${starValue} star${starValue === 1 ? "" : "s"}`}
            onClick={() => onChange(starValue)}
            onKeyDown={(e) => {
              // Native radiogroup arrow navigation
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                onChange(Math.min(starValue + 1, max));
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                onChange(Math.max(starValue - 1, 1));
              }
            }}
            className={`p-0.5 rounded transition-colors hover:text-[#0866FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 cursor-pointer`}
          >
            <Star fill={fill} size={sizeConfig.star} interactive hovered={false} />
          </button>
        );
      })}

      {!compact && showValue && !isUnrated && (
        <span className={`ml-1.5 ${sizeConfig.text} font-semibold text-[#171717] tabular-nums`}>
          {numericValue.toFixed(1)}
        </span>
      )}
    </div>
  );
}