import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Spinner
// Circular loading indicator per docs/DESIGN_SYSTEM.md §5.12 / §9.5:
// 16 / 20 / 32px, 1.5px stroke, 720ms linear rotation, no gradient, no glow.
// Drawn as a 270° arc (no translucent track), so only approved colours are used.
//
// Accessibility:
//  - With a label (default "Loading") it renders role="status" with the label
//    as screen-reader-only text. The graphic itself is aria-hidden.
//  - label="" makes it purely decorative (aria-hidden, no role). Use that
//    where the surrounding control already announces the state, for example
//    inside a Button that sets aria-busy.
//  - Reduced motion: rotation is removed (motion-reduce:animate-none), leaving
//    a static arc; globals.css also neutralises animations in that mode.
//
// Colours: blue on light surfaces, white on dark / blue surfaces. Choose the
// variant for contrast with the background (blue on white 4.82:1, on
// grey-light 4.38:1; both exceed the 3:1 needed for graphics). "current"
// inherits the surrounding text colour.
//
// No hooks and no handlers, so no "use client" directive is needed.
// =============================================================================

export type SpinnerSize = "sm" | "md" | "lg";
export type SpinnerVariant = "blue" | "black" | "grey" | "white" | "current";

export interface SpinnerProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  size?: SpinnerSize;
  variant?: SpinnerVariant;
  /** Screen-reader text. Pass a translated string; "" makes the spinner decorative. */
  label?: string;
}

// strokeWidth is in a 24-unit viewBox, scaled so every size renders a 1.5px line.
const SIZES: Record<SpinnerSize, { box: string; stroke: number }> = {
  sm: { box: "h-4 w-4", stroke: 2.25 }, // 16px
  md: { box: "h-5 w-5", stroke: 1.8 }, // 20px
  lg: { box: "h-8 w-8", stroke: 1.125 }, // 32px
};

const VARIANTS: Record<SpinnerVariant, string> = {
  blue: "text-blue",
  black: "text-black",
  grey: "text-grey-medium",
  white: "text-white",
  current: "",
};

export function Spinner({
  size = "md",
  variant = "blue",
  label = "Loading",
  className = "",
  ...rest
}: SpinnerProps) {
  const s = SIZES[size];
  const isDecorative = label === "";

  return (
    <span
      {...rest}
      role={isDecorative ? undefined : "status"}
      aria-hidden={isDecorative ? true : undefined}
      className={`inline-flex shrink-0 ${VARIANTS[variant]} ${className}`.trim()}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={s.stroke}
        strokeLinecap="round"
        className={`${s.box} animate-spin [animation-duration:720ms] motion-reduce:animate-none`}
      >
        <path d="M12 3a9 9 0 1 1-9 9" />
      </svg>
      {!isDecorative && <span className="sr-only">{label}</span>}
    </span>
  );
}