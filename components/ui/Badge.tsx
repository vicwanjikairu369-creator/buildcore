import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Badge
// Compact status / category label (docs/DESIGN_SYSTEM.md §2.4 Status table).
// Meaning always comes from the visible text; the optional dot is decorative
// and hidden from assistive technology, so status never relies on colour alone.
//
// Contrast rules applied (§2.5): green, amber and blue are never used as small
// text. Success / warning / primary use a tinted fill with black text and carry
// their colour in the dot. Danger is the "Critical" treatment: black fill,
// white text (there is no red in the palette).
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber only.
// No hooks and no handlers of its own, so no "use client" is needed.
// =============================================================================

export type BadgeVariant =
  | "default"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "neutral";
export type BadgeSize = "sm" | "md";
export type BadgeElement = "span" | "div" | "li";

export interface BadgeProps extends React.HTMLAttributes<HTMLElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  /** Small decorative dot before the label. The label must still state the status. */
  dot?: boolean;
  /** Element to render. Use "li" inside a list, "span" inline (default). */
  as?: BadgeElement;
}

const VARIANTS: Record<BadgeVariant, { badge: string; dot: string }> = {
  // Generic label or category: white with a hairline border.
  default: {
    badge: "border-border-strong bg-white text-black",
    dot: "bg-grey-medium",
  },
  // Brand: featured, new, promoted.
  primary: {
    badge: "border-transparent bg-blue/10 text-black",
    dot: "bg-blue",
  },
  // Verified, approved, complete, available.
  success: {
    badge: "border-transparent bg-green/12 text-black",
    dot: "bg-green",
  },
  // Pending, in review, expiring.
  warning: {
    badge: "border-transparent bg-amber/16 text-black",
    dot: "bg-amber",
  },
  // Critical: failed, rejected, overdue, blocked.
  danger: {
    badge: "border-transparent bg-black text-white",
    dot: "bg-amber",
  },
  // Draft, archived, informational.
  neutral: {
    badge: "border-transparent bg-grey-light text-grey-medium",
    dot: "bg-grey-medium",
  },
};

const SIZES: Record<BadgeSize, string> = {
  sm: "h-5 px-2 text-[12px]",
  md: "h-6 px-2.5 text-[13px]",
};

export function Badge({
  variant = "default",
  size = "md",
  dot = false,
  as: Tag = "span",
  className = "",
  children,
  ...rest
}: BadgeProps) {
  const styles = VARIANTS[variant];

  return (
    <Tag
      {...rest}
      className={[
        "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border",
        "font-medium leading-none",
        styles.badge,
        SIZES[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${styles.dot}`}
        />
      )}
      {children}
    </Tag>
  );
}