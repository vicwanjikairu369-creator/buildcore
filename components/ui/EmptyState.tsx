import React from "react";

type EmptyStateProps = {
  /** Optional icon or SVG illustration */
  icon?: React.ReactNode;
  /** Main heading */
  title: string;
  /** Descriptive message below the title */
  description?: string;
  /** Actions (usually buttons) rendered below the description */
  children?: React.ReactNode;
  /** Secondary content or links below actions */
  footer?: React.ReactNode;
  /** Size variant */
  variant?: "default" | "compact";
  /** Add a dashed border for inline dashboard use */
  bordered?: boolean;
  /** Heading level for semantic hierarchy (default: 3) */
  headingLevel?: 2 | 3 | 4;
  /** Custom CSS classes */
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  children,
  footer,
  variant = "default",
  bordered = false,
  headingLevel = 3,
  className = "",
}: EmptyStateProps) {
  const isCompact = variant === "compact";
  const HeadingTag = `h${headingLevel}` as "h2" | "h3" | "h4";

  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center text-center w-full
        ${isCompact ? "px-4 py-8" : "px-6 py-16 md:py-24"}
        ${bordered ? "border-2 border-dashed border-[#E4E6EB] rounded-xl bg-[#F2F4F7]/30" : ""}
        ${className}
      `}
    >
      {/* Icon */}
      {icon && (
        <div
          className={`flex items-center justify-center text-[#65676B] shrink-0
            ${isCompact ? "w-10 h-10 mb-3" : "w-16 h-16 mb-6"}
          `}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      {/* Title */}
      <HeadingTag
        className={`font-semibold text-[#171717] 
          ${isCompact ? "text-base" : "text-lg md:text-xl"}
        `}
      >
        {title}
      </HeadingTag>

      {/* Description */}
      {description && (
        <p
          className={`text-[#65676B] mt-2 max-w-md mx-auto
            ${isCompact ? "text-xs" : "text-sm md:text-base"}
          `}
        >
          {description}
        </p>
      )}

      {/* Actions */}
      {children && (
        <div
          className={`flex flex-wrap items-center justify-center gap-3
            ${isCompact ? "mt-4" : "mt-6"}
          `}
        >
          {children}
        </div>
      )}

      {/* Footer */}
      {footer && (
        <div className="mt-6 text-xs text-[#65676B]">
          {footer}
        </div>
      )}
    </div>
  );
}