"use client";

import { useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { type PaginationMeta } from "@/features/discovery/types";

// =============================================================================
// TYPES
// =============================================================================

interface DiscoveryPaginationProps {
  /** 
   * The pagination metadata returned from the discovery service.
   * Can be null if the repository is unimplemented or errored.
   */
  meta: PaginationMeta | null;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function DiscoveryPagination({ meta }: DiscoveryPaginationProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // If we have no meta, or it's explicitly the last page with no results, don't render.
  // We also don't render if we are on the first page and there is no next page.
  if (!meta || (meta.isLastPage && !meta.nextCursor)) {
    return null;
  }

  // Current page is derived from the URL, defaulting to 1.
  const currentPage = Number(searchParams.get("page")) || 1;

  const handlePageChange = (newPage: number, cursor: string | null) => {
    if (newPage < 1) return;
    
    const params = new URLSearchParams(searchParams.toString());
    
    // Update page number
    if (newPage === 1) {
      params.delete("page");
    } else {
      params.set("page", String(newPage));
    }

    // Update cursor if provided
    if (cursor) {
      params.set("cursor", cursor);
    } else {
      params.delete("cursor");
    }

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: true });
    });
  };

  return (
    <nav 
      aria-label="Pagination" 
      className="flex items-center justify-between border-t border-[#E4E6EB] pt-6 mt-12"
    >
      {/* Mobile view */}
      <div className="flex flex-1 justify-between sm:hidden">
        <Button
          variant="outline"
          onClick={() => handlePageChange(currentPage - 1, null)} // In reality, you'd need to track cursor history for backwards navigation
          disabled={currentPage <= 1 || isPending}
          className="text-sm"
        >
          Previous
        </Button>
        <Button
          variant="outline"
          onClick={() => handlePageChange(currentPage + 1, meta.nextCursor)}
          disabled={meta.isLastPage || !meta.nextCursor || isPending}
          className="text-sm"
        >
          Next
        </Button>
      </div>

      {/* Desktop view */}
      <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-[#65676B]">
            Showing page <span className="font-medium text-[#171717]">{currentPage}</span>
            {meta.totalCount != null && (
              <> of about <span className="font-medium text-[#171717]">{Math.ceil(meta.totalCount / meta.appliedLimit)}</span> pages</>
            )}
          </p>
        </div>
        
        <div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage - 1, null)}
              disabled={currentPage <= 1 || isPending}
              className="px-3"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            
            {/* If we don't have totalCount, we can't render page numbers safely. We render the current page indicator. */}
            {meta.totalCount === undefined ? (
              <span className="text-sm font-medium text-[#171717] px-4">
                Page {currentPage}
              </span>
            ) : (
              // Basic page number generation (could be expanded to show 1...3,4,5...10)
              <div className="flex items-center space-x-1">
                 {/* Placeholder for a more advanced page-number algorithm if needed */}
                 <span className="text-sm text-[#65676B] px-2">Page {currentPage}</span>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage + 1, meta.nextCursor)}
              disabled={meta.isLastPage || !meta.nextCursor || isPending}
              className="px-3"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}