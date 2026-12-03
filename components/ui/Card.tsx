import * as React from "react";
import Link from "next/link";

// =============================================================================
// BUILDCORE SOLUTIONS — Card
// Presentational surface with optional header, title, description, body and
// footer regions. Server component (next/link handles its own boundary when
// `href` is used).
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// Border colours #E4E7EC and #C9CDD3 are design-system neutral hairlines
// (docs/DESIGN_SYSTEM.md §5.1), not brand colours.
// =============================================================================

export type CardVariant = "standard" | "bordered" | "elevated";

export type CardElement =
  | "div"
  | "article"
  | "section"
  | "li"
  | "aside"
  | "figure";

export interface CardProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  as?: CardElement;
  variant?: CardVariant;
  /** When set, the card renders as a link. Content must not contain nested interactives. */
  href?: string;
  title?: string;
  titleAs?: "h2" | "h3" | "h4" | "h5" | "h6";
  description?: string;
  /** Custom header region. Renders above title/description if both are present. */
  header?: React.ReactNode;
  /** Footer region at the bottom of the card. */
  footer?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

const BASE = "flex flex-col gap-4 overflow-hidden rounded-[4px] bg-white p-5";

const VARIANTS: Record<CardVariant, string> = {
  standard: "border border-[#E4E7EC]",
  bordered: "border border-[#C9CDD3]",
  elevated:
    "border border-[#E4E7EC] shadow-[0_1px_2px_rgba(23,23,23,0.06)]",
};

const INTERACTIVE = [
  "transition-colors duration-150",
  "hover:border-[#C9CDD3] hover:no-underline",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-white",
].join(" ");

export function Card({
  as = "div",
  variant = "standard",
  href,
  title,
  titleAs: TitleTag = "h3",
  description,
  header,
  footer,
  className = "",
  children,
  ...rest
}: CardProps) {
  const hasHeading = Boolean(title || description);

  const content = (
    <>
      {header && <div>{header}</div>}

      {hasHeading && (
        <div>
          {title && (
            <TitleTag className="text-h4 font-semibold leading-snug text-black">
              {title}
            </TitleTag>
          )}
          {description && (
            <p
              className={`text-body-s leading-relaxed text-grey-medium ${
                title ? "mt-2" : ""
              }`}
            >
              {description}
            </p>
          )}
        </div>
      )}

      {children && <div>{children}</div>}

      {footer && <div>{footer}</div>}
    </>
  );

  const classes = [
    BASE,
    VARIANTS[variant],
    href ? INTERACTIVE : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (href) {
    return (
      <Link href={href} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  const Component = as;
  return (
    <Component className={classes} {...rest}>
      {content}
    </Component>
  );
}