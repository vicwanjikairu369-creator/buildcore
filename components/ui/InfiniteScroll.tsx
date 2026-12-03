"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from "react";

// --- Types ---
type InfiniteScrollProps = {
  /** The content to display (already-rendered items) */
  children: ReactNode;
  /** Whether more content exists to be loaded */
  hasMore: boolean;
  /** Whether a load is currently in progress */
  isLoading?: boolean;
  /** Callback fired when the sentinel enters view or the button is clicked */
  onLoadMore: () => void;
  /** Distance from viewport at which to trigger loading (default: "200px") */
  rootMargin?: string;
  /** IntersectionObserver threshold (0-1). Default: 0 */
  threshold?: number;
  /** Custom label for the manual "Load more" button */
  loadMoreLabel?: string;
  /** Custom message shown when hasMore is false */
  endMessage?: string;
  /** Optional error state (shown above the manual button) */
  error?: string | null;
  /** Optional retry callback when error is present */
  onRetry?: () => void;
  /** Custom class for the wrapper */
  className?: string;
};

export function InfiniteScroll({
  children,
  hasMore,
  isLoading = false,
  onLoadMore,
  rootMargin = "200px",
  threshold = 0,
  loadMoreLabel = "Load more",
  endMessage = "You've reached the end.",
  error,
  onRetry,
  className = "",
}: InfiniteScrollProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isIntersecting, setIsIntersecting] = useState(false);

  // --- Keep onLoadMore in a ref to avoid re-observing on every parent render ---
  const onLoadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  // --- Guard: only fire when allowed ---
  const canTrigger = hasMore && !isLoading && !error;

  // --- Effect 1: trigger load when sentinel is intersecting ---
  useEffect(() => {
    if (isIntersecting && canTrigger) {
      onLoadMoreRef.current();
    }
  }, [isIntersecting, canTrigger]);

  // --- Effect 2: set up IntersectionObserver ---
  useEffect(() => {
    // Graceful fallback: no IntersectionObserver → manual button only
    if (typeof IntersectionObserver === "undefined") return;
    if (!hasMore) return; // Stop observing when done

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsIntersecting(entry?.isIntersecting ?? false);
      },
      { rootMargin, threshold }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, rootMargin, threshold]);

  // --- Manual button handler ---
  const handleManualLoad = useCallback(() => {
    if (!canTrigger) return;
    onLoadMoreRef.current();
  }, [canTrigger]);

  return (
    <div className={`w-full ${className}`}>
      {/* Loaded content */}
      {children}

      {/* Sentinel (invisible observation target) */}
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="w-full h-px"
      />

      {/* Loading state */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 py-6 text-sm text-[#65676B]"
        >
          <svg className="w-4 h-4 animate-spin text-[#0866FF]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span>Loading more...</span>
        </div>
      )}

      {/* Error state */}
      {error && !isLoading && (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-6 text-center"
        >
          <p className="text-sm text-[#D92D20]">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0863FF] rounded-md hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Manual "Load more" button (always available when hasMore and no error) */}
      {hasMore && !isLoading && !error && (
        <div className="flex justify-center py-6">
          <button
            type="button"
            onClick={handleManualLoad}
            className="px-4 py-2 text-sm font-medium text-[#171717] bg-white border border-[#E4E6EB] rounded-md hover:bg-[#F2F4F7] hover:border-[#65676B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
          >
            {loadMoreLabel}
          </button>
        </div>
      )}

      {/* End of content message */}
      {!hasMore && !isLoading && !error && (
        <p
          role="status"
          aria-live="polite"
          className="text-center text-xs text-[#65676B] py-6"
        >
          {endMessage}
        </p>
      )}
    </div>
  );
}