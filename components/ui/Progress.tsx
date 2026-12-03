"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Progress
// Determinate or indeterminate progressbar with optional label, value and
// description. Compact mode for dense tables and dashboards.
// Palette: white / black / blue / grey-light / grey-medium / green / amber
// only. No purple. Track #F2F4F7 is the grey-light token.
//
// ARIA: for indeterminate, aria-valuenow/min/max are deliberately OMITTED
// per the WAI-ARIA spec — the absence of valuenow is the indeterminate signal.
//
// Indeterminate keyframes are inlined via a conditional <style> tag, so
// globals.css does not need modification. Duplicate instances are harmless.
// =============================================================================

export type ProgressSize = "sm" | "md" | "lg";
export type ProgressVariant = "default" | "primary" | "warning" | "neutral";

export interface ProgressProps {
  value?: number;
  min?: number;
  max?: number;
  indeterminate?: boolean;
  size?: ProgressSize;
  variant?: ProgressVariant;
  label?: string;
  description?: string;
  showValue?: boolean;
  valueFormatter?: (value: number, percent: number) => string;
  compact?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

const TRACK_HEIGHT: Record<ProgressSize, string> = {
  sm: "h-1",
  md: "h-2",
  lg: "h-3",
};

const FILL_COLOR: Record<ProgressVariant, string> = {
  default: "bg-green",
  primary: "bg-blue",
  warning: "bg-amber",
  neutral: "bg-grey-medium",
};

const INDETERMINATE_CSS = `
@keyframes bc-progress-indeterminate {
  0%   { transform: translateX(-100%); }
  100% { transform: translateX(250%); }
}
`;

export function Progress({
  value = 0,
  min = 0,
  max = 100,
  indeterminate = false,
  size = "md",
  variant = "default",
  label,
  description,
  showValue = true,
  valueFormatter,
  compact = false,
  className = "",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: ProgressProps) {
  const labelId = React.useId();
  const descId = React.useId();

  // Safe value computation
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : 100;
  const safeValue = Number.isFinite(value) ? value : safeMin;
  const clampedValue = Math.max(safeMin, Math.min(safeMax, safeValue));
  const percent =
    safeMax > safeMin
      ? Math.max(
          0,
          Math.min(
            100,
            ((clampedValue - safeMin) / (safeMax - safeMin)) * 100
          )
        )
      : 0;

  const displayValue =
    valueFormatter?.(clampedValue, percent) ?? `${Math.round(percent)}%`;

  // ARIA wiring
  const describedByParts: string[] = [];
  if (description) describedByParts.push(descId);
  if (ariaDescribedBy) describedByParts.push(ariaDescribedBy);
  const describedBy =
    describedByParts.length > 0 ? describedByParts.join(" ") : undefined;

  const labelledBy =
    ariaLabelledBy ?? (!compact && label ? labelId : undefined);
  const finalAriaLabel = !labelledBy
    ? ariaLabel ?? (compact && label ? label : undefined)
    : undefined;

  const commonAria = {
    role: "progressbar" as const,
    "aria-labelledby": labelledBy,
    "aria-label": finalAriaLabel,
    "aria-describedby": describedBy,
  };

  const ariaProps = indeterminate
    ? commonAria
    : {
        ...commonAria,
        "aria-valuemin": safeMin,
        "aria-valuemax": safeMax,
        "aria-valuenow": clampedValue,
        "aria-valuetext": displayValue,
      };

  const trackClass = [
    "relative w-full overflow-hidden rounded-full bg-grey-light",
    TRACK_HEIGHT[size],
  ].join(" ");

  const fillClass = [
    "h-full rounded-full",
    FILL_COLOR[variant],
    "transition-[width] duration-300 ease-out motion-reduce:transition-none",
  ].join(" ");

  const indeterminateFillClass = [
    "h-full w-[40%] rounded-full",
    FILL_COLOR[variant],
    "animate-[bc-progress-indeterminate_1.5s_ease-in-out_infinite]",
    "motion-reduce:w-1/3 motion-reduce:animate-none",
  ].join(" ");

  // Compact: bar only, description becomes sr-only if provided.
  if (compact) {
    return (
      <div className={className}>
        {indeterminate && <style>{INDETERMINATE_CSS}</style>}
        {description && (
          <p id={descId} className="sr-only">
            {description}
          </p>
        )}
        <div {...ariaProps} className={trackClass}>
          {indeterminate ? (
            <div className={indeterminateFillClass} />
          ) : (
            <div className={fillClass} style={{ width: `${percent}%` }} />
          )}
        </div>
      </div>
    );
  }

  const showHeader = Boolean(label) || (showValue && !indeterminate);

  return (
    <div className={className}>
      {indeterminate && <style>{INDETERMINATE_CSS}</style>}

      {showHeader && (
        <div className="mb-1.5 flex items-baseline gap-3">
          {label && (
            <span
              id={labelId}
              className="min-w-0 break-words text-[13px] font-medium leading-snug text-black"
            >
              {label}
            </span>
          )}
          {showValue && !indeterminate && (
            <span className="ml-auto shrink-0 text-[13px] font-medium tabular-nums text-grey-medium">
              {displayValue}
            </span>
          )}
        </div>
      )}

      <div {...ariaProps} className={trackClass}>
        {indeterminate ? (
          <div className={indeterminateFillClass} />
        ) : (
          <div className={fillClass} style={{ width: `${percent}%` }} />
        )}
      </div>

      {description && (
        <p
          id={descId}
          className="mt-1.5 text-[12px] leading-snug text-grey-medium"
        >
          {description}
        </p>
      )}
    </div>
  );
}