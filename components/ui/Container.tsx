import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Container
// Responsive max-width + centred + scaled horizontal padding.
// Supersedes .container-marketing / .container-reading / .container-dashboard
// in app/globals.css (which used flat 16px padding at every breakpoint).
// Padding follows docs/DESIGN_SYSTEM.md §5.1: 16 → 24 → 32 → 40 → 64 px.
// Server component. No client JavaScript.
// =============================================================================

type ContainerElement =
  | "div"
  | "section"
  | "article"
  | "main"
  | "header"
  | "footer"
  | "aside"
  | "nav";

type ContainerVariant = "standard" | "narrow" | "wide" | "full";

export interface ContainerProps extends React.HTMLAttributes<HTMLElement> {
  as?: ContainerElement;
  variant?: ContainerVariant;
  children: React.ReactNode;
}

const MAX_WIDTH: Record<ContainerVariant, string> = {
  standard: "max-w-[1280px]",
  narrow: "max-w-[720px]",
  wide: "max-w-[1600px]",
  full: "max-w-none",
};

const PADDING = "px-4 sm:px-6 lg:px-8 xl:px-10 2xl:px-16";

export function Container({
  as: Component = "div",
  variant = "standard",
  className = "",
  children,
  ...rest
}: ContainerProps) {
  return (
    <Component
      className={["mx-auto w-full", PADDING, MAX_WIDTH[variant], className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </Component>
  );
}