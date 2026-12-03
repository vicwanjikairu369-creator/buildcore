"use client";

import React, {
  useRef,
  useState,
  useEffect,
  useMemo,
  useCallback,
  ReactNode,
} from "react";

// --- Types ---
type VirtualizedListProps<T> = {
  /** The full list of items to virtualize */
  items: T[];
  /** Render function for each item */
  renderItem: (item: T, index: number) => ReactNode;
  /** Fixed height of each row in pixels */
  itemHeight: number;
  /** Container height (px or CSS string). Default: "600px" */
  containerHeight?: number | string;
  /** Number of items rendered above/below the visible area (default: 3) */
  overscan?: number;
  /** Custom key extractor (default: index) */
  getKey?: (item: T, index: number) => string | number;
  /** Optional empty state content */
  emptyContent?: ReactNode;
  /** Optional loading state content */
  loadingContent?: ReactNode;
  /** Show loading state */
  isLoading?: boolean;
  /** Custom class for the outer container */
  className?: string;
  /** Accessible label for the list */
  ariaLabel?: string;
};

export function VirtualizedList<T>({
  items,
  renderItem,
  itemHeight,
  containerHeight = "600px",
  overscan = 3,
  getKey,
  emptyContent,
  loadingContent,
  isLoading = false,
  className = "",
  ariaLabel = "Scrollable list",
}: VirtualizedListProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);

  // --- Measure viewport on mount and on resize ---
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateHeight = () => {
      setViewportHeight(el.clientHeight);
    };

    // Initial measurement
    updateHeight();

    // ResizeObserver for container size changes
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    } else {
      // Fallback for older browsers
      window.addEventListener("resize", updateHeight);
      return () => window.removeEventListener("resize", updateHeight);
    }
  }, []);

  // --- Scroll handler ---
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  // --- Compute visible window ---
  const { startIndex, endIndex, offsetY, totalHeight } = useMemo(() => {
    const total = items.length;
    if (total === 0) {
      return { startIndex: 0, endIndex: 0, offsetY: 0, totalHeight: 0 };
    }

    // Clamp viewportHeight to a sensible minimum to avoid 0-height flashes
    const effectiveHeight = viewportHeight || 600;

    const firstVisible = Math.floor(scrollTop / itemHeight);
    const start = Math.max(0, firstVisible - overscan);
    const visibleCount = Math.ceil(effectiveHeight / itemHeight) + 1;
    const end = Math.min(total, start + visibleCount + overscan * 2);

    return {
      startIndex: start,
      endIndex: end,
      offsetY: start * itemHeight,
      totalHeight: total * itemHeight,
    };
  }, [scrollTop, viewportHeight, itemHeight, items.length, overscan]);

  // --- Slice of items to render ---
  const visibleItems = useMemo(() => {
    return items.slice(startIndex, endIndex);
  }, [items, startIndex, endIndex]);

  // --- Empty state ---
  if (items.length === 0 && !isLoading) {
    return (
      <div className={`w-full ${className}`}>
        {emptyContent || (
          <div className="flex items-center justify-center py-16 text-sm text-[#65676B]">
            No items to display.
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      tabIndex={0}
      role="list"
      aria-label={ariaLabel}
      aria-busy={isLoading}
      style={{
        height: containerHeight,
        overflowY: "auto",
        overflowX: "hidden",
        position: "relative",
      }}
      className={`w-full bg-white border border-[#E4E6EB] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] ${className}`}
    >
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          {loadingContent || (
            <div className="flex flex-col items-center gap-3 text-[#65676B]">
              <svg className="w-6 h-6 animate-spin text-[#0866FF]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <span className="text-sm">Loading...</span>
            </div>
          )}
        </div>
      ) : (
        /* Inner container with total height */
        <div style={{ height: totalHeight, position: "relative" }}>
          {/* Visible slice, offset by startIndex */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              transform: `translateY(${offsetY}px)`,
            }}
          >
            {visibleItems.map((item, i) => {
              const actualIndex = startIndex + i;
              const key = getKey ? getKey(item, actualIndex) : actualIndex;

              return (
                <div
                  key={key}
                  role="listitem"
                  aria-setsize={items.length}
                  aria-posinset={actualIndex + 1}
                  style={{ height: itemHeight }}
                  className="w-full"
                >
                  {renderItem(item, actualIndex)}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}