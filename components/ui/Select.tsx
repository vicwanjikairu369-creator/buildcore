"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Select
// Native <select> with accessible label, helper text, error, placeholder.
// Mirrors Input.tsx and Textarea.tsx styling so forms look uniform.
// Palette: white / black / blue / grey-light / grey-medium / amber only.
// Border colours #C9CDD3 / #E4E7EC / #A9AEB6 are design-system neutrals
// (docs/DESIGN_SYSTEM.md §5.5).
//
// Uses appearance-none + inline chevron for visual consistency across
// browsers. The picker that opens on tap is fully native (per §5.10).
//
// `size` is omitted — a multi-row listbox is not a form pattern we want.
// If `options` is provided, `children` is ignored.
// =============================================================================

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  label?: string;
  helperText?: string;
  error?: string;
  placeholder?: string;
  /** Structured options. If set, `children` is ignored. */
  options?: readonly SelectOption[];
  /** Default true. Set false to let the select size to content. */
  fullWidth?: boolean;
  containerClassName?: string;
  ref?: React.Ref<HTMLSelectElement>;
}

export function Select({
  id: providedId,
  label,
  helperText,
  error,
  placeholder,
  options,
  fullWidth = true,
  required,
  disabled,
  className = "",
  containerClassName = "",
  children,
  ref,
  "aria-describedby": externalDescribedBy,
  ...rest
}: SelectProps) {
  const generatedId = React.useId();
  const id = providedId ?? generatedId;
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;

  const hasError = Boolean(error);
  const autoDescribedBy = hasError ? errorId : helperText ? helperId : undefined;
  const ariaDescribedBy =
    [externalDescribedBy, autoDescribedBy].filter(Boolean).join(" ") ||
    undefined;

  const stateClasses = hasError
    ? "border-2 border-black focus:ring-blue"
    : disabled
      ? "border border-[#E4E7EC]"
      : "border border-[#C9CDD3] hover:border-[#A9AEB6] focus:border-blue focus:ring-blue";

  const surfaceClasses = disabled
    ? "bg-grey-light text-grey-medium/60 cursor-not-allowed"
    : "bg-white text-black";

  return (
    <div
      className={`flex flex-col ${fullWidth ? "w-full" : ""} ${containerClassName}`.trim()}
    >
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
        <select
          ref={ref}
          id={id}
          required={required}
          disabled={disabled}
          aria-invalid={hasError || undefined}
          aria-describedby={ariaDescribedBy}
          className={[
            "h-12 w-full appearance-none rounded-[2px] pl-3 pr-10 text-[16px] sm:h-10 sm:text-[15px]",
            "transition-colors duration-150",
            "focus:outline-none focus:ring-2 focus:ring-offset-1",
            stateClasses,
            surfaceClasses,
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((o) => (
                <option key={o.value} value={o.value} disabled={o.disabled}>
                  {o.label}
                </option>
              ))
            : children}
        </select>

        <svg
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-medium"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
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