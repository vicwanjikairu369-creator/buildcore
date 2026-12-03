import React from "react";

type ButtonGroupOrientation = "horizontal" | "vertical";

type ButtonGroupProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Direction of the group */
  orientation?: ButtonGroupOrientation;
  /** Visually attach buttons (remove gaps, merge borders, flatten inner radiuses) */
  attached?: boolean;
  /** Allow buttons to wrap onto multiple lines (horizontal only) */
  wrap?: boolean;
  /** Accessible label describing the group's purpose */
  "aria-label"?: string;
};

export function ButtonGroup({
  orientation = "horizontal",
  attached = false,
  wrap = false,
  className = "",
  children,
  ...rest
}: ButtonGroupProps) {
  const isHorizontal = orientation === "horizontal";
  const shouldWrap = wrap && isHorizontal && !attached;

  // --- Base Layout ---
  const layoutClass = isHorizontal
    ? `flex flex-row items-center ${shouldWrap ? "flex-wrap" : ""}`
    : "flex flex-col items-stretch";

  // --- Spacing (when not attached) ---
  const spacingClass = attached ? "gap-0" : isHorizontal ? "gap-2" : "gap-2";

  // --- Attached Styling (border merging + inner radius flattening) ---
  const attachedClass = attached
    ? isHorizontal
      ? `
        [&>*]:rounded-none
        [&>*:first-child]:rounded-l-md
        [&>*:last-child]:rounded-r-md
        [&>*:not(:first-child)]:border-l-0
        [&>*:not(:last-child)]:border-r-0
      `
      : `
        [&>*]:rounded-none
        [&>*:first-child]:rounded-t-md
        [&>*:last-child]:rounded-b-md
        [&>*:not(:first-child)]:border-t-0
        [&>*:not(:last-child)]:border-b-0
      `
    : "";

  return (
    <div
      role="group"
      aria-orientation={isHorizontal ? undefined : "vertical"}
      className={`inline-flex ${layoutClass} ${spacingClass} ${attachedClass} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}