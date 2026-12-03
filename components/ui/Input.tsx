"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Input
// Accessible form input. Supports label, helper text, error, leading/trailing
// content, all native input types. Native HTML validation is preserved.
// Palette: white / black / blue / grey-light / grey-medium / amber only.
// Border colours #C9CDD3 and #E4E7EC are design-system neutral hairlines
// (docs/DESIGN_SYSTEM.md §5.5).
//
// Error style uses black border + amber icon + black message — there is no
// red in the palette. This is the design-system-correct treatment.
// =============================================================================

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  containerClassName?: string;
  ref?: React.Ref<HTMLInputElement>;
}

export function Input({
  id: providedId,
  label,
  helperText,
  error,
  leading,
  trailing,
  type = "text",
  required,
  disabled,
  className = "",
  containerClassName = "",
  ref,
  "aria-describedby": externalDescribedBy,
  ...rest
}: InputProps) {
  const generatedId = React.useId();
  const id = providedId ?? generatedId;
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;

  const hasError = Boolean(error);
  const autoDescribedBy = hasError ? errorId : helperText ? helperId : undefined;
  const ariaDescribedBy =
    [externalDescribedBy, autoDescribedBy].filter(Boolean).join(" ") ||
    undefined;

  // Padding must leave room for leading/trailing overlays.
  const paddingX = [
    leading ? "pl-10" : "pl-3",
    trailing ? "pr-10" : "pr-3",
  ].join(" ");

  // State-dependent border and background.
  const stateClasses = hasError
    ? "border-2 border-black focus:ring-blue"
    : disabled
      ? "border border-[#E4E7EC]"
      : "border border-[#C9CDD3] hover:border-[#A9AEB6] focus:border-blue focus:ring-blue";

  const surfaceClasses = disabled ? "bg-grey-light text-grey-medium/60 cursor-not-allowed" : "bg-white text-black";

  return (
    <div className={`flex w-full flex-col ${containerClassName}`.trim()}>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 text-[14px] font-medium text-black"
        >
          {label}
          {required && (
            <>
              <span aria-hidden="true" className="ml-1 text-grey-medium">
                *
              </span>
              <span className="sr-only"> (required)</span>
            </>
          )}
        </label>
      )}

      <div className="relative">
        {leading && (
          <span className="pointer-events-none absolute left-3 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center text-grey-medium">
            {leading}
          </span>
        )}

        <input
          ref={ref}
          id={id}
          type={type}
          required={required}
          disabled={disabled}
          aria-invalid={hasError || undefined}
          aria-describedby={ariaDescribedBy}
          className={[
            "h-12 w-full rounded-[2px] text-[16px] sm:h-10 sm:text-[15px]",
            "placeholder:text-grey-medium",
            "transition-colors duration-150",
            "focus:outline-none focus:ring-2 focus:ring-offset-1",
            paddingX,
            stateClasses,
            surfaceClasses,
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...rest}
        />

        {trailing && (
          <span className="absolute right-3 top-1/2 inline-flex h-5 min-w-[1.25rem] -translate-y-1/2 items-center justify-center text-grey-medium">
            {trailing}
          </span>
        )}
      </div>

      {hasError ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 flex items-start gap-1.5 text-[14px] leading-snug text-black"
        >
          <svg
            className="mt-0.5 h-4 w-4 shrink-0 text-amber"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            <path d="M12 9v4M12 17h.01" />
          </svg>
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p
          id={helperId}
          className="mt-1.5 text-[14px] leading-snug text-grey-medium"
        >
          {helperText}
        </p>
      ) : null}
    </div>
  );
}