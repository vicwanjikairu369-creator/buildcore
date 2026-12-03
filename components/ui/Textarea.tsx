"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Textarea
// Accessible multiline input. Mirrors Input.tsx styling and accessibility
// conventions. Native HTML validation preserved.
// Palette: white / black / blue / grey-light / grey-medium / amber only.
//
// `children` is intentionally omitted — textarea content belongs in `value`
// or `defaultValue`. Amber is never used as text on white (see
// docs/DESIGN_SYSTEM.md §2.5); the counter turns black at limit instead.
// =============================================================================

export type TextareaResize = "vertical" | "none" | "horizontal" | "both";

export interface TextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "children"> {
  label?: string;
  helperText?: string;
  error?: string;
  showCount?: boolean;
  resizable?: TextareaResize;
  containerClassName?: string;
  ref?: React.Ref<HTMLTextAreaElement>;
}

const RESIZE_CLASS: Record<TextareaResize, string> = {
  vertical: "resize-y",
  none: "resize-none",
  horizontal: "resize-x",
  both: "resize",
};

export function Textarea({
  id: providedId,
  label,
  helperText,
  error,
  rows = 4,
  maxLength,
  showCount,
  resizable = "vertical",
  required,
  disabled,
  value,
  defaultValue,
  onChange,
  className = "",
  containerClassName = "",
  ref,
  "aria-describedby": externalDescribedBy,
  ...rest
}: TextareaProps) {
  const generatedId = React.useId();
  const id = providedId ?? generatedId;
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;

  const hasError = Boolean(error);

  // Character counter — works for both controlled and uncontrolled usage
  // without an effect. In the uncontrolled path we track length ourselves;
  // in the controlled path we read straight from `value`.
  const isControlled = value !== undefined;
  const [uncontrolledLength, setUncontrolledLength] = React.useState(
    String(defaultValue ?? "").length
  );
  const currentLength = isControlled
    ? String(value).length
    : uncontrolledLength;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!isControlled) setUncontrolledLength(e.target.value.length);
    onChange?.(e);
  };

  const counterEnabled = showCount ?? maxLength !== undefined;
  const atLimit = maxLength !== undefined && currentLength >= maxLength;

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

      <textarea
        ref={ref}
        id={id}
        rows={rows}
        maxLength={maxLength}
        required={required}
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        className={[
          "min-h-[96px] w-full rounded-[2px] px-3 py-2.5 text-[16px] sm:text-[15px]",
          "placeholder:text-grey-medium",
          "transition-colors duration-150",
          "focus:outline-none focus:ring-2 focus:ring-offset-1",
          RESIZE_CLASS[resizable],
          stateClasses,
          surfaceClasses,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      />

      {(hasError || helperText || counterEnabled) && (
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {hasError ? (
              <p
                id={errorId}
                role="alert"
                className="flex items-start gap-1.5 text-[14px] leading-snug text-black"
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
                className="text-[14px] leading-snug text-grey-medium"
              >
                {helperText}
              </p>
            ) : null}
          </div>

          {counterEnabled && (
            <p
              className={`shrink-0 text-[12px] tabular-nums ${
                atLimit ? "font-medium text-black" : "text-grey-medium"
              }`}
              aria-live="polite"
            >
              {currentLength}
              {maxLength !== undefined ? `/${maxLength}` : ""}
            </p>
          )}
        </div>
      )}
    </div>
  );
}