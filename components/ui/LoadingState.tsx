import React from "react";
import { Spinner } from "./Spinner";

type LoadingStateProps = {
  /** The main message. Defaults to "Loading..." */
  message?: string;
  /** Optional supporting description */
  description?: string;
  /** Determinate progress value (0-100). If omitted, shows an indeterminate spinner. */
  progress?: number;
  /** Display variant */
  variant?: "standard" | "compact" | "fullscreen";
  /** Optional skeleton placeholders to render instead of the spinner */
  skeleton?: React.ReactNode;
  /** Custom CSS classes */
  className?: string;
};

export function LoadingState({
  message = "Loading...",
  description,
  progress,
  variant = "standard",
  skeleton,
  className = "",
}: LoadingStateProps) {
  const isCompact = variant === "compact";
  const isFullscreen = variant === "fullscreen";

  // Validate progress
  const hasProgress = typeof progress === "number" && !isNaN(progress);
  const safeProgress = hasProgress ? Math.min(Math.max(progress, 0), 100) : 0;

  // If skeleton is provided, render it directly (the parent controls its layout)
  if (skeleton) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        className={`w-full ${isFullscreen ? "fixed inset-0 z-50 bg-white/90 backdrop-blur-sm p-8 overflow-y-auto" : ""} ${className}`}
      >
        <span className="sr-only">{message}</span>
        {description && <span className="sr-only">{description}</span>}
        <div className={isFullscreen ? "max-w-4xl mx-auto" : ""}>{skeleton}</div>
      </div>
    );
  }

  // Otherwise render spinner / progress
  const content = (
    <div
      className={`flex flex-col items-center justify-center text-center w-full
        ${isCompact ? "px-4 py-6" : isFullscreen ? "h-full min-h-[400px]" : "px-6 py-16 md:py-24"}
      `}
    >
      {/* Indicator */}
      <div className={isCompact ? "mb-3" : "mb-5"}>
        {hasProgress ? (
          <div className="flex flex-col items-center gap-3 w-full max-w-xs">
            <div className="w-full h-1.5 bg-[#F2F4F7] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0866FF] transition-all duration-300 ease-out motion-reduce:transition-none"
                style={{ width: `${safeProgress}%` }}
                role="progressbar"
                aria-valuenow={safeProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
            <span className="text-sm font-medium text-[#171717]">{safeProgress}%</span>
          </div>
        ) : (
          <Spinner size={isCompact ? "sm" : "md"} />
        )}
      </div>

      {/* Text */}
      <p
        className={`font-medium text-[#171717]
          ${isCompact ? "text-sm" : "text-base"}
        `}
      >
        {message}
      </p>
      {description && (
        <p
          className={`text-[#65676B] mt-1.5 max-w-md mx-auto
            ${isCompact ? "text-xs" : "text-sm"}
          `}
        >
          {description}
        </p>
      )}
    </div>
  );

  // Fullscreen wrapper
  if (isFullscreen) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        className={`fixed inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-sm ${className}`}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`w-full ${className}`}
    >
      {content}
    </div>
  );
}