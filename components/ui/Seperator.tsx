import React from "react";

type SeparatorProps = {
  /** Orientation of the separator */
  orientation?: "horizontal" | "vertical";
  /** Optional text label (only works with horizontal orientation) */
  label?: string;
  /** Custom CSS classes for margin, width, etc. */
  className?: string;
  /** If true, role="none" and aria-hidden="true". If false, role="separator" */
  decorative?: boolean;
};

export function Separator({
  orientation = "horizontal",
  label,
  className = "",
  decorative = true,
}: SeparatorProps) {
  // --- Semantic Attributes ---
  const semanticProps = decorative
    ? { role: "none", "aria-hidden": true as const }
    : { role: "separator", "aria-orientation": orientation };

  // --- Base Styles ---
  const baseStyles = "bg-[#E4E6EB] shrink-0";
  
  // --- Orientation & Spacing Styles ---
  const orientationStyles = {
    horizontal: "h-px w-full my-4",
    vertical: "w-px h-full min-h-[1em] mx-4 self-stretch",
  };

  // --- Labelled Variant (Horizontal Only) ---
  if (label && orientation === "horizontal") {
    return (
      <div
        {...semanticProps}
        className={`flex items-center w-full my-6 ${className}`}
      >
        <div className="flex-1 h-px bg-[#E4E6EB]" />
        <span className="px-3 text-xs font-semibold text-[#65676B] uppercase tracking-wider">
          {label}
        </span>
        <div className="flex-1 h-px bg-[#E4E6EB]" />
      </div>
    );
  }

  // --- Standard Horizontal Variant ---
  if (orientation === "horizontal") {
    return (
      <hr
        {...semanticProps}
        className={`border-none ${baseStyles} ${orientationStyles.horizontal} ${className}`}
      />
    );
  }

  // --- Standard Vertical Variant ---
  return (
    <div
      {...semanticProps}
      className={`${baseStyles} ${orientationStyles.vertical} ${className}`}
    />
  );
}