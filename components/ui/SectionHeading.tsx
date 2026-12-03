import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — SectionHeading
// Consistent section-level headings with optional eyebrow, description and
// action area. Server component. No client JavaScript.
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
//
// Visual size is derived from the semantic tag (as) so the design system's
// type scale is never violated by accident. Use className to override.
// =============================================================================

export type SectionHeadingLevel = "h1" | "h2" | "h3" | "h4";
export type SectionHeadingAlign = "left" | "center";

export interface SectionHeadingProps {
  title: string;
  eyebrow?: string;
  description?: string;
  /** Semantic heading tag. Default: "h2" — correct for sections in a page. */
  as?: SectionHeadingLevel;
  /** Text alignment and action placement. Default: "left". */
  align?: SectionHeadingAlign;
  /** Passed to the heading element for aria-labelledby on the parent section. */
  id?: string;
  className?: string;
  /** Action area — a link, button, or small cluster. Optional. */
  children?: React.ReactNode;
}

const HEADING_SIZE: Record<SectionHeadingLevel, string> = {
  h1: "text-display-l",
  h2: "text-display-m",
  h3: "text-h2",
  h4: "text-h3",
};

export function SectionHeading({
  title,
  eyebrow,
  description,
  as: Heading = "h2",
  align = "left",
  id,
  className = "",
  children,
}: SectionHeadingProps) {
  const isCenter = align === "center";
  const hasActions = Boolean(children);

  const headingBlock = (
    <div className={isCenter ? "mx-auto max-w-[720px] text-center" : "min-w-0"}>
      {eyebrow && (
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-grey-medium">
          {eyebrow}
        </p>
      )}
      <Heading
        id={id}
        className={[
          "font-display font-semibold text-black text-balance",
          HEADING_SIZE[Heading],
          eyebrow ? "mt-3" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {title}
      </Heading>
      {description && (
        <p
          className={[
            "mt-4 max-w-[60ch] text-body leading-relaxed text-grey-medium",
            isCenter ? "mx-auto" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {description}
        </p>
      )}
    </div>
  );

  return (
    <div className={className}>
      {hasActions && !isCenter ? (
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          {headingBlock}
          <div className="shrink-0">{children}</div>
        </div>
      ) : (
        <>
          {headingBlock}
          {hasActions && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {children}
            </div>
          )}
        </>
      )}
    </div>
  );
}