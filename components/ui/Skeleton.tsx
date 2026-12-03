import React from "react";

type SkeletonProps = {
  /** Shape of the skeleton */
  variant?: "text" | "circular" | "rectangular" | "rounded";
  /** Width of the skeleton (accepts Tailwind classes or inline styles) */
  width?: string | number;
  /** Height of the skeleton (accepts Tailwind classes or inline styles) */
  height?: string | number;
  /** Custom border radius if variant is not enough */
  radius?: string;
  /** Custom CSS classes */
  className?: string;
  /** Turn off the pulse animation */
  animate?: boolean;
};

export function Skeleton({
  variant = "text",
  width,
  height,
  radius,
  className = "",
  animate = true,
}: SkeletonProps) {
  // Base styles applied to all skeletons
  const baseStyles = "bg-[#F2F4F7] relative overflow-hidden";
  
  // Animation handling (respects reduced motion)
  const animationStyles = animate 
    ? "animate-pulse motion-reduce:animate-none" 
    : "";

  // Shape handling
  const variantStyles = {
    text: "h-4 w-full rounded-md",
    circular: "rounded-full shrink-0",
    rectangular: "rounded-none",
    rounded: "rounded-xl",
  }[variant];

  // Inline styles for dynamic sizing (if numbers are passed)
  const inlineStyles: React.CSSProperties = {
    width: typeof width === "number" ? `${width}px` : width,
    height: typeof height === "number" ? `${height}px` : height,
    borderRadius: radius,
  };

  return (
    <div
      aria-hidden="true"
      className={`${baseStyles} ${animationStyles} ${variantStyles} ${className}`}
      style={inlineStyles}
    />
  );
}

/** 
 * Helper component to wrap groups of skeletons for screen readers.
 * Use this around a complex layout of Skeleton components.
 */
export function SkeletonGroup({
  children,
  label = "Loading content...",
  className = "",
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={className}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}