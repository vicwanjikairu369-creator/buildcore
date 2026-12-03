"use client";

import { useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ArrowUpDown } from "lucide-react";

import {
  type DiscoveryCategory,
  type DiscoverySortOption,
} from "@/features/discovery/types";
import { getSortOptionsForCategory } from "@/features/discovery/filters";

// =============================================================================
// TYPES
// =============================================================================

interface DiscoverySortControlProps {
  category: DiscoveryCategory;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function DiscoverySortControl({ category }: DiscoverySortControlProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Fetch only the sorting options valid for this category.
  // e.g., "price-asc" only shows if the category supports pricing.
  const sortOptions = getSortOptionsForCategory(category);

  // Determine current sort. Falls back to "relevance" if missing or invalid.
  const currentSortParam = searchParams.get("sort");
  const isValidSort = sortOptions.some((opt) => opt.value === currentSortParam);
  const currentSort = isValidSort ? currentSortParam : "relevance";

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSort = e.target.value;
    const params = new URLSearchParams(searchParams.toString());

    if (newSort === "relevance") {
      // Don't clutter the URL if it's the default sort
      params.delete("sort");
    } else {
      params.set("sort", newSort);
    }

    // CRITICAL: Reset pagination when sort changes. 
    // Otherwise, the user might see an empty page if the new sort has fewer results.
    params.delete("page");
    params.delete("cursor");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  // If a category has no sorting options (unlikely, as "relevance" is always there), 
  // don't render the control at all.
  if (sortOptions.length <= 1) return null;

  return (
    <div className="flex items-center gap-3">
      <label 
        htmlFor="discovery-sort" 
        className="text-sm font-medium text-[#65676B] whitespace-nowrap flex items-center gap-2"
      >
        <ArrowUpDown className="w-4 h-4" />
        <span className="hidden sm:inline">Sort by</span>
      </label>
      
      <div className="relative">
        <select
          id="discovery-sort"
          value={currentSort || "relevance"}
          onChange={handleSortChange}
          disabled={isPending}
          className="appearance-none bg-[#FFFFFF] border border-[#E4E6EB] text-[#171717] text-sm font-medium rounded-sm py-1.5 pl-3 pr-8 focus:outline-none focus:border-[#0866FF] focus:ring-1 focus:ring-[#0866FF] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        
        {/* Custom Chevron to replace the default browser arrow for consistent styling */}
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[#65676B]">
          <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20">
            <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
          </svg>
        </div>
      </div>
    </div>
  );
}