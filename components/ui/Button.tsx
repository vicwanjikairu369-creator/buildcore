"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Button
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// 44x44 touch target on every size via ::after pseudo-element
// (docs/DESIGN_SYSTEM.md §5.4). Does not change visual height.
// Danger uses black fill (not red) per docs/DESIGN_SYSTEM.md §5.14.
// =============================================================================

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
}

// -----------------------------------------------------------------------------
// Class maps
// -----------------------------------------------------------------------------

const BASE = [
  "relative inline-flex select-none items-center justify-center gap-2",
  "font-medium whitespace-nowrap rounded-[4px]",
  "transition-colors duration-150",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-white",
  "disabled:cursor-not-allowed disabled:opacity-60",
  // 44x44 touch target without changing visual size.
  "after:content-[''] after:absolute after:left-1/2 after:top-1/2",
  "after:min-h-[44px] after:min-w-[44px]",
  "after:-translate-x-1/2 after:-translate-y-1/2",
].join(" ");

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-blue text-white enabled:hover:bg-[#0557DB] enabled:active:bg-[#0448B8]",
  secondary:
    "bg-white text-blue border border-blue enabled:hover:bg-blue/[0.06] enabled:active:bg-blue/[0.10]",
  outline:
    "bg-transparent text-black border border-[#C9CDD3] enabled:hover:bg-black/[0.04] enabled:active:bg-black/[0.08]",
  ghost:
    "bg-transparent text-blue enabled:hover:bg-black/[0.04] enabled:active:bg-black/[0.08]",
  danger:
    "bg-black text-white enabled:hover:bg-[#2a2a2a] enabled:active:bg-[#333333]",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-[14px]",
  lg: "h-12 px-6 text-[15px]",
};

// -----------------------------------------------------------------------------
// Spinner — inherits currentColor so it matches every variant automatically.
// -----------------------------------------------------------------------------

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

// -----------------------------------------------------------------------------
// Button
// -----------------------------------------------------------------------------

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  leadingIcon,
  trailingIcon,
  type = "button",
  disabled,
  className = "",
  children,
  ref,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        BASE,
        VARIANTS[variant],
        SIZES[size],
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      <span
        className={`inline-flex items-center gap-2 ${loading ? "invisible" : ""}`}
      >
        {leadingIcon && (
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
            {leadingIcon}
          </span>
        )}
        {children}
        {trailingIcon && (
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
            {trailingIcon}
          </span>
        )}
      </span>

      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      )}
    </button>
  );
}