"use client";

import React, { useMemo } from "react";

type PaginationProps = {
  /** The current active page (1-indexed) */
  currentPage: number;
  /** Total number of pages */
  totalPages: number;
  /** Callback fired when the page changes */
  onPageChange: (page: number) => void;
  /** How many pages to show on either side of the current page (default: 1) */
  siblingCount?: number;
  /** Optional total results count to display */
  totalResults?: number;
  /** Optional items per page count to display */
  itemsPerPage?: number;
  /** Custom CSS classes */
  className?: string;
};

// --- Utility: Generate page range with ellipsis ---
const DOTS = "...";

const range = (start: number, end: number) => {
  const length = end - start + 1;
  return Array.from({ length }, (_, i) => start + i);
};

const usePaginationRange = (
  currentPage: number,
  totalPages: number,
  siblingCount: number
) => {
  return useMemo(() => {
    // Total buttons = first + last + current + 2 siblings + 2 dots
    const totalPageNumbers = siblingCount + 5;

    // Case 1: If total pages is less than the number we want to show, show all
    if (totalPages <= totalPageNumbers) {
      return range(1, totalPages);
    }

    const leftSiblingIndex = Math.max(currentPage - siblingCount, 1);
    const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPages);

    const shouldShowLeftDots = leftSiblingIndex > 2;
    const shouldShowRightDots = rightSiblingIndex < totalPages - 2;

    const firstPageIndex = 1;
    const lastPageIndex = totalPages;

    // Case 2: No left dots, but right dots
    if (!shouldShowLeftDots && shouldShowRightDots) {
      const leftItemCount = 3 + 2 * siblingCount;
      const leftRange = range(1, leftItemCount);
      return [...leftRange, DOTS, totalPages];
    }

    // Case 3: No right dots, but left dots
    if (shouldShowLeftDots && !shouldShowRightDots) {
      const rightItemCount = 3 + 2 * siblingCount;
      const rightRange = range(totalPages - rightItemCount + 1, totalPages);
      return [firstPageIndex, DOTS, ...rightRange];
    }

    // Case 4: Both left and right dots
    if (shouldShowLeftDots && shouldShowRightDots) {
      const middleRange = range(leftSiblingIndex, rightSiblingIndex);
      return [firstPageIndex, DOTS, ...middleRange, DOTS, lastPageIndex];
    }

    return [];
  }, [currentPage, totalPages, siblingCount]);
};

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  siblingCount = 1,
  totalResults,
  itemsPerPage,
  className = "",
}: PaginationProps) {
  // Guard against invalid props
  const safeTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), safeTotalPages);

  const paginationRange = usePaginationRange(
    safeCurrentPage,
    safeTotalPages,
    siblingCount
  );

  if (safeTotalPages <= 1) return null;

  const onNext = () => {
    if (safeCurrentPage < safeTotalPages) onPageChange(safeCurrentPage + 1);
  };

  const onPrevious = () => {
    if (safeCurrentPage > 1) onPageChange(safeCurrentPage - 1);
  };

  // Calculate results info text
  let resultsInfo = "";
  if (totalResults !== undefined && itemsPerPage !== undefined) {
    const start = (safeCurrentPage - 1) * itemsPerPage + 1;
    const end = Math.min(safeCurrentPage * itemsPerPage, totalResults);
    resultsInfo = `Showing ${start}-${end} of ${totalResults}`;
  } else if (totalResults !== undefined) {
    resultsInfo = `${totalResults} results`;
  }

  const baseButtonStyles = "inline-flex items-center justify-center h-9 min-w-[36px] px-3 text-sm font-medium rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1";

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 py-4 ${className}`}>
      {/* Results Info */}
      <div className="text-sm text-[#65676B] order-2 sm:order-1">
        {resultsInfo && <p>{resultsInfo}</p>}
      </div>

      {/* Navigation */}
      <nav aria-label="Pagination" className="order-1 sm:order-2">
        <ul className="flex items-center gap-1">
          {/* First Page (Desktop only) */}
          <li className="hidden md:block">
            <button
              onClick={() => onPageChange(1)}
              disabled={safeCurrentPage === 1}
              aria-label="Go to first page"
              className={`${baseButtonStyles} border border-[#E4E6EB] bg-white text-[#171717] hover:bg-[#F2F4F7] disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          </li>

          {/* Previous Page */}
          <li>
            <button
              onClick={onPrevious}
              disabled={safeCurrentPage === 1}
              aria-label="Go to previous page"
              className={`${baseButtonStyles} border border-[#E4E6EB] bg-white text-[#171717] hover:bg-[#F2F4F7] disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </li>

          {/* Page Numbers */}
          {paginationRange.map((page, index) => {
            if (page === DOTS) {
              return (
                <li key={`dots-${index}`} className="hidden sm:flex items-center justify-center h-9 px-2 text-[#65676B]">
                  &#8230;
                </li>
              );
            }

            const pageNum = page as number;
            const isActive = pageNum === safeCurrentPage;

            return (
              <li key={pageNum} className={isActive ? "" : "hidden sm:block"}>
                <button
                  onClick={() => onPageChange(pageNum)}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={`Go to page ${pageNum}`}
                  className={`${baseButtonStyles} ${
                    isActive
                      ? "bg-[#0866FF] text-white"
                      : "border border-[#E4E6EB] bg-white text-[#171717] hover:bg-[#F2F4F7]"
                  }`}
                >
                  {pageNum}
                </button>
              </li>
            );
          })}

          {/* Mobile Current Page Indicator */}
          <li className="sm:hidden px-2 text-sm font-medium text-[#65676B]">
            Page {safeCurrentPage} of {safeTotalPages}
          </li>

          {/* Next Page */}
          <li>
            <button
              onClick={onNext}
              disabled={safeCurrentPage === safeTotalPages}
              aria-label="Go to next page"
              className={`${baseButtonStyles} border border-[#E4E6EB] bg-white text-[#171717] hover:bg-[#F2F4F7] disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </li>

          {/* Last Page (Desktop only) */}
          <li className="hidden md:block">
            <button
              onClick={() => onPageChange(safeTotalPages)}
              disabled={safeCurrentPage === safeTotalPages}
              aria-label="Go to last page"
              className={`${baseButtonStyles} border border-[#E4E6EB] bg-white text-[#171717] hover:bg-[#F2F4F7] disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}