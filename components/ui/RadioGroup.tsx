import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — RadioGroup
// Native radio inputs inside a fieldset/legend. The visible circle is a styled
// sibling of a visually-hidden input, so form submission, arrow-key navigation
// and screen reader semantics stay native (same technique as Checkbox.tsx).
// Selection is shown by a filled inner dot AND a blue border (not colour alone).
// Errors use black border + amber icon + black text (no red in the palette).
// Palette: white / black / blue / grey-light / grey-medium / amber only.
//
// No hooks beyond useId and no event handlers of its own, so this file needs
// no "use client" directive and adds no JavaScript for server-action forms.
//
// className          -> each visible radio circle (same convention as Checkbox)
// containerClassName -> the outer <fieldset>
// ref                -> the <fieldset> element
// =============================================================================

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps
  extends Omit<
    React.FieldsetHTMLAttributes<HTMLFieldSetElement>,
    "onChange" | "defaultValue" | "children"
  > {
  /** Group label, rendered as the fieldset <legend>. */
  label: React.ReactNode;
  description?: string;
  options: readonly RadioOption[];
  /** Shared radio name. Generated when omitted. */
  name?: string;
  /** Controlled value. Pair with onChange. */
  value?: string;
  /** Uncontrolled initial value. */
  defaultValue?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  required?: boolean;
  error?: string;
  /** Horizontal rows wrap and fall back to a column below the sm breakpoint. */
  orientation?: "vertical" | "horizontal";
  /** Applied to each visible radio circle. */
  className?: string;
  /** Applied to the outer fieldset. */
  containerClassName?: string;
  ref?: React.Ref<HTMLFieldSetElement>;
}

export function RadioGroup({
  id: providedId,
  label,
  description,
  options,
  name: providedName,
  value,
  defaultValue,
  onChange,
  required,
  disabled,
  error,
  orientation = "vertical",
  className = "",
  containerClassName = "",
  ref,
  "aria-describedby": externalDescribedBy,
  ...rest
}: RadioGroupProps) {
  const generatedId = React.useId();
  const id = providedId ?? generatedId;
  const name = providedName ?? id; // a shared name is what makes it a native radio group
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;

  const hasError = Boolean(error);
  const ariaDescribedBy =
    [
      externalDescribedBy,
      description ? descriptionId : undefined,
      hasError ? errorId : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const layout =
    orientation === "horizontal"
      ? "flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-8"
      : "flex flex-col";

  return (
    <fieldset
      {...rest}
      ref={ref}
      id={id}
      role="radiogroup"
      disabled={disabled}
      aria-required={required || undefined}
      aria-invalid={hasError || undefined}
      aria-describedby={ariaDescribedBy}
      className={`min-w-0 ${containerClassName}`.trim()}
    >
      <legend className="mb-1.5 text-[14px] font-medium text-black">
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-1 text-grey-medium">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </legend>

      {description && (
        <p
          id={descriptionId}
          className="mb-1.5 text-[14px] leading-snug text-grey-medium"
        >
          {description}
        </p>
      )}

      <div className={layout}>
        {options.map((option, index) => {
          const optionId = `${id}-option-${index}`;
          const optionDescriptionId = `${optionId}-description`;
          const isDisabled = Boolean(disabled || option.disabled);

          // Controlled when `value` is provided, otherwise uncontrolled.
          const selection =
            value !== undefined
              ? { checked: value === option.value }
              : { defaultChecked: defaultValue === option.value };

          const circleState = isDisabled
            ? "border-[1.5px] border-border-hairline bg-grey-light"
            : hasError
              ? "border-2 border-black bg-white peer-checked:border-blue"
              : "border-[1.5px] border-grey-medium bg-white peer-checked:border-blue";

          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={`flex min-h-11 items-start gap-3 py-2.5 ${
                isDisabled ? "cursor-not-allowed" : "cursor-pointer"
              }`}
            >
              <input
                id={optionId}
                type="radio"
                name={name}
                value={option.value}
                required={required}
                disabled={isDisabled}
                onChange={onChange}
                aria-describedby={
                  option.description ? optionDescriptionId : undefined
                }
                className="peer sr-only"
                {...selection}
              />

              <span
                aria-hidden="true"
                className={[
                  "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                  "transition-colors duration-150",
                  "peer-focus-visible:ring-2 peer-focus-visible:ring-blue",
                  "peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white",
                  "peer-checked:[&>span]:opacity-100",
                  circleState,
                  className,
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full opacity-0 transition-opacity duration-150 ${
                    isDisabled ? "bg-grey-medium/60" : "bg-blue"
                  }`}
                />
              </span>

              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className={`break-words text-[14px] font-medium leading-snug ${
                    isDisabled ? "text-grey-medium/60" : "text-black"
                  }`}
                >
                  {option.label}
                </span>
                {option.description && (
                  <span
                    id={optionDescriptionId}
                    className="break-words text-[13px] leading-snug text-grey-medium"
                  >
                    {option.description}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>

      {hasError && (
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
      )}
    </fieldset>
  );
}