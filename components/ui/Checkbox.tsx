"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Checkbox
// Native input with visually-styled sibling box. Preserves form submission,
// keyboard interaction and screen reader semantics while allowing exact
// design-system styling (20×20, 2px radius, 1.5px border, blue fill).
// 44×44 tap target via after pseudo-element on the visual box.
// Palette: white / black / blue / grey-light / grey-medium / amber only.
// =============================================================================

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label: React.ReactNode;
  description?: string;
  indeterminate?: boolean;
  error?: string;
  /** Applied to the visible checkbox box (border, radius, size adjustments). */
  className?: string;
  /** Applied to the outer wrapper (spacing, margins between fields). */
  containerClassName?: string;
  ref?: React.Ref<HTMLInputElement>;
}

export function Checkbox({
  id: providedId,
  label,
  description,
  indeterminate = false,
  error,
  disabled,
  required,
  className = "",
  containerClassName = "",
  ref,
  "aria-describedby": externalDescribedBy,
  ...rest
}: CheckboxProps) {
  const generatedId = React.useId();
  const id = providedId ?? generatedId;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;

  const internalRef = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => internalRef.current!, []);

  React.useEffect(() => {
    if (internalRef.current) {
      internalRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  const hasError = Boolean(error);
  const autoDescribedBy = hasError
    ? errorId
    : description
      ? descriptionId
      : undefined;
  const ariaDescribedBy =
    [externalDescribedBy, autoDescribedBy].filter(Boolean).join(" ") ||
    undefined;

  // Base box styles (layout + tap target + focus ring)
  const boxBase = [
    "relative mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center",
    "rounded-[2px] border-[1.5px] transition-colors duration-150",
    // 44×44 tap target (box is 20×20 visually; after extends to 44×44)
    "after:absolute after:-inset-3 after:content-['']",
    // Focus ring driven by peer-focus-visible on the sr-only input
    "peer-focus-visible:ring-2 peer-focus-visible:ring-blue",
    "peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white",
  ];

  // State-dependent fill and border
  const boxState = disabled
    ? "border-[#E4E7EC] bg-grey-light peer-checked:[&_svg]:opacity-100"
    : indeterminate
      ? "border-blue bg-blue"
      : [
          "border-grey-medium bg-white",
          "peer-checked:border-blue peer-checked:bg-blue",
          "peer-checked:[&_svg]:opacity-100",
        ].join(" ");

  const iconColor = disabled ? "text-grey-medium/60" : "text-white";

  return (
    <div className={`flex flex-col ${containerClassName}`.trim()}>
      <label
        htmlFor={id}
        className={`inline-flex items-start gap-3 py-1 ${
          disabled ? "cursor-not-allowed" : "cursor-pointer"
        }`}
      >
        <input
          ref={internalRef}
          id={id}
          type="checkbox"
          disabled={disabled}
          required={required}
          aria-invalid={hasError || undefined}
          aria-describedby={ariaDescribedBy}
          className="peer sr-only"
          {...rest}
        />

        <span
          aria-hidden="true"
          className={[...boxBase, boxState, className].filter(Boolean).join(" ")}
        >
          {indeterminate ? (
            <svg
              className={`h-3 w-3 ${iconColor}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
            >
              <path d="M5 12h14" />
            </svg>
          ) : (
            <svg
              className={`h-3.5 w-3.5 opacity-0 transition-opacity duration-150 ${iconColor}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          )}
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={`text-[14px] font-medium leading-snug ${
              disabled ? "text-grey-medium/60" : "text-black"
            }`}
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
          </span>
          {description && (
            <span
              id={descriptionId}
              className="text-[13px] leading-snug text-grey-medium"
            >
              {description}
            </span>
          )}
        </span>
      </label>

      {hasError && (
        <p
          id={errorId}
          role="alert"
          className="ml-8 mt-1 flex items-start gap-1.5 text-[13px] leading-snug text-black"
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
      )}
    </div>
  );
}