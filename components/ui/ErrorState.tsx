import React from "react";

type ErrorStateProps = {
  /** Clear, user-facing error title */
  title?: string;
  /** Helpful explanation of what the user can do */
  description?: string;
  /** Callback for the retry button */
  onRetry?: () => void;
  /** Custom label for the retry button (default: "Try Again") */
  retryLabel?: string;
  /** Show a loading state on the retry button */
  isRetrying?: boolean;
  /** Optional secondary action callback */
  onSecondaryAction?: () => void;
  /** Label for the secondary action */
  secondaryLabel?: string;
  /** Display variant */
  variant?: "standard" | "compact";
  /** Custom CSS classes */
  className?: string;
};

export function ErrorState({
  title = "Something went wrong",
  description = "An unexpected error occurred. Please try again.",
  onRetry,
  retryLabel = "Try Again",
  isRetrying = false,
  onSecondaryAction,
  secondaryLabel,
  variant = "standard",
  className = "",
}: ErrorStateProps) {
  const isCompact = variant === "compact";

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center text-center w-full
        ${isCompact ? "px-4 py-8" : "px-6 py-16 md:py-24"}
        ${className}
      `}
    >
      {/* Icon (Amber warning) */}
      <div
        className={`flex items-center justify-center shrink-0 text-[#E6A23C]
          ${isCompact ? "w-10 h-10 mb-3" : "w-16 h-16 mb-6"}
        `}
        aria-hidden="true"
      >
        <svg 
          className={isCompact ? "w-8 h-8" : "w-12 h-12"} 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor" 
          strokeWidth={1.5}
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
          />
        </svg>
      </div>

      {/* Title */}
      <h3
        className={`font-semibold text-[#171717] 
          ${isCompact ? "text-base" : "text-lg md:text-xl"}
        `}
      >
        {title}
      </h3>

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
      {(onRetry || onSecondaryAction) && (
        <div
          className={`flex flex-wrap items-center justify-center gap-3
            ${isCompact ? "mt-4" : "mt-6"}
          `}
        >
          {onRetry && (
            <button
              onClick={onRetry}
              disabled={isRetrying}
              className={`inline-flex items-center justify-center gap-2 font-semibold rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2
                ${isCompact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"}
                ${isRetrying 
                  ? "bg-[#0866FF]/50 text-white/80 cursor-not-allowed" 
                  : "bg-[#0866FF] text-white hover:bg-blue-600"
                }
              `}
            >
              {isRetrying ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Retrying...
                </>
              ) : (
                retryLabel
              )}
            </button>
          )}

          {onSecondaryAction && secondaryLabel && (
            <button
              onClick={onSecondaryAction}
              className={`inline-flex items-center justify-center font-semibold rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2
                ${isCompact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"}
                bg-[#F2F4F7] text-[#171717] hover:bg-[#E4E6EB]
              `}
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}