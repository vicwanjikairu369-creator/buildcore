"use client";

import React from "react";

// --- Types ---
type IconButtonSize = "xs" | "sm" | "md" | "lg" | "xl";
type IconButtonVariant = "default" | "primary" | "secondary" | "ghost" | "outline" | "destructive";
type ButtonType = "button" | "submit" | "reset";

type IconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** The icon to render (required) */
  icon: React.ReactNode;
  /** Accessible label — REQUIRED for screen readers */
  label: string;
  /** Size of the button */
  size?: IconButtonSize;
  /** Visual variant */
  variant?: IconButtonVariant;
  /** Show a loading spinner (replaces icon) */
  loading?: boolean;
  /** Native button type */
  type?: ButtonType;
};

// --- Size Config ---
const SIZE_MAP: Record<IconButtonSize, { button: string; icon: string; spinner: string }> = {
  xs: { button: "h-6 w-6", icon: "w-3 h-3", spinner: "w-3 h-3" },
  sm: { button: "h-7 w-7", icon: "w-3.5 h-3.5", spinner: "w-3.5 h-3.5" },
  md: { button: "h-9 w-9", icon: "w-4 h-4", spinner: "w-4 h-4" },
  lg: { button: "h-10 w-10", icon: "w-5 h-5", spinner: "w-5 h-5" },
  xl: { button: "h-12 w-12", icon: "w-6 h-6", spinner: "w-6 h-6" },
};

// --- Variant Config ---
const VARIANT_MAP: Record<IconButtonVariant, string> = {
  default: "bg-white border border-[#E4E6EB] text-[#171717] hover:bg-[#F2F4F7]",
  primary: "bg-[#0866FF] text-white hover:bg-blue-600",
  secondary: "bg-[#F2F4F7] text-[#171717] hover:bg-[#E4E6EB]",
  ghost: "bg-transparent text-[#65676B] hover:bg-[#F2F4F7] hover:text-[#171717]",
  outline: "bg-transparent border border-[#E4E6EB] text-[#171717] hover:bg-[#F2F4F7]",
  destructive: "bg-transparent text-[#D92D20] hover:bg-[#D92D20]/10",
};

export function IconButton({
  icon,
  label,
  size = "md",
  variant = "default",
  loading = false,
  type = "button",
  disabled,
  className = "",
  ...rest
}: IconButtonProps) {
  const sizeConfig = SIZE_MAP[size];
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-label={label}
      aria-busy={loading || undefined}
      title={label}
      className={`inline-flex items-center justify-center rounded-md transition-colors shrink-0
        ${sizeConfig.button}
        ${VARIANT_MAP[variant]}
        ${isDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
        focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2
        ${className}
      `}
      {...rest}
    >
      {loading ? (
        <svg
          className={`animate-spin ${sizeConfig.spinner}`}
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      ) : (
        <span className={`inline-flex items-center justify-center ${sizeConfig.icon}`} aria-hidden="true">
          {icon}
        </span>
      )}
    </button>
  );
}