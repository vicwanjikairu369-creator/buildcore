"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { X, ChevronDown, Filter } from "lucide-react";

import {
  type DiscoveryCategory,
} from "@/features/discovery/types";
import {
  DISCOVERY_FILTERS_BY_CATEGORY,
  getSortOptionsForCategory,
  type FilterDefinition,
} from "@/features/discovery/filters";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

// =============================================================================
// TYPES
// =============================================================================

interface DiscoveryFilterPanelProps {
  category: DiscoveryCategory;
  /** Optional: In the future, dynamic options will be passed as props from the server component */
  dynamicOptions?: Record<string, { value: string; label: string }[]>;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function DiscoveryFilterPanel({ category, dynamicOptions = {} }: DiscoveryFilterPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // The filters available for this specific category
  const filters = DISCOVERY_FILTERS_BY_CATEGORY[category] || [];
  const sortOptions = getSortOptionsForCategory(category);

  // Helper to construct new URLs without losing existing search params (like `q`)
  const updateUrl = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    
    if (value === null || value === "") {
      params.delete(key);
    } else {
      params.set(key, value);
    }

    // Reset pagination if a filter changes
    params.delete("page");
    params.delete("cursor");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const clearAllFilters = () => {
    const params = new URLSearchParams();
    // Preserve category and query only
    if (searchParams.has("category")) params.set("category", searchParams.get("category")!);
    if (searchParams.has("q")) params.set("q", searchParams.get("q")!);
    
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const activeFilterCount = filters.filter(f => searchParams.has(f.key)).length 
    + (searchParams.has("sort") ? 1 : 0);

  // If there are no filters for this category, render nothing.
  if (filters.length === 0) return null;

  return (
    <div className="w-full bg-[#FFFFFF]">
      {/* Mobile Toggle */}
      <div className="lg:hidden mb-4">
        <Button
          variant="outline"
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          className="w-full flex justify-between items-center bg-[#F2F4F7] border-[#E4E6EB] text-[#171717]"
        >
          <span className="flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${isMobileOpen ? "rotate-180" : ""}`} />
        </Button>
      </div>

      {/* Panel Content */}
      <div className={`${isMobileOpen ? "block" : "hidden"} lg:block space-y-6 lg:space-y-8`}>
        
        {/* Header */}
        <div className="hidden lg:flex items-center justify-between border-b border-[#E4E6EB] pb-4">
          <h2 className="font-semibold text-[#171717]">Filters</h2>
          {activeFilterCount > 0 && (
            <button
              onClick={clearAllFilters}
              className="text-sm text-[#0866FF] hover:underline"
              disabled={isPending}
            >
              Clear all
            </button>
          )}
        </div>

        {/* Sort */}
        <div className="space-y-3">
          <label htmlFor="sort-select" className="text-sm font-medium text-[#171717]">
            Sort by
          </label>
          <select
            id="sort-select"
            value={searchParams.get("sort") || "relevance"}
            onChange={(e) => updateUrl("sort", e.target.value)}
            className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
            disabled={isPending}
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Dynamic Filters */}
        {filters.map((filter) => (
          <FilterControl
            key={filter.key}
            filter={filter}
            currentValue={searchParams.get(filter.key)}
            onChange={(val) => updateUrl(filter.key, val)}
            options={dynamicOptions[filter.key]}
            disabled={isPending}
          />
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// FILTER CONTROL SUB-COMPONENT
// =============================================================================

interface FilterControlProps {
  filter: FilterDefinition;
  currentValue: string | null;
  onChange: (value: string | null) => void;
  options?: { value: string; label: string }[];
  disabled?: boolean;
}

function FilterControl({ filter, currentValue, onChange, options, disabled }: FilterControlProps) {
  // 1. Boolean
  if (filter.type === "boolean") {
    return (
      <div className="flex items-center space-x-3">
        <input
          type="checkbox"
          id={`filter-${filter.key}`}
          checked={currentValue === "true"}
          onChange={(e) => onChange(e.target.checked ? "true" : null)}
          className="w-4 h-4 text-[#0866FF] border-[#E4E6EB] rounded-sm focus:ring-[#0866FF]"
          disabled={disabled}
        />
        <label htmlFor={`filter-${filter.key}`} className="text-sm font-medium text-[#171717] cursor-pointer">
          {filter.label}
        </label>
      </div>
    );
  }

  // 2. Select & Multiselect (Simplified as Select for now)
  if (filter.type === "select" || filter.type === "multiselect") {
    // If dynamic and no options provided yet, disable it.
    const isDynamicAndUnavailable = filter.dynamic && (!options || options.length === 0);
    const availableOptions = filter.options || options || [];

    return (
      <div className="space-y-3">
        <label htmlFor={`filter-${filter.key}`} className="text-sm font-medium text-[#171717]">
          {filter.label}
        </label>
        {isDynamicAndUnavailable ? (
          <div className="text-xs text-[#65676B] bg-[#F2F4F7] p-2 rounded-sm border border-[#E4E6EB]">
            Options are loading or unavailable.
          </div>
        ) : (
          <select
            id={`filter-${filter.key}`}
            value={currentValue || ""}
            onChange={(e) => onChange(e.target.value || null)}
            className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
            disabled={disabled}
          >
            <option value="">Any</option>
            {availableOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </div>
    );
  }

  // 3. Text
  if (filter.type === "text") {
    return (
      <div className="space-y-3">
        <label htmlFor={`filter-${filter.key}`} className="text-sm font-medium text-[#171717]">
          {filter.label}
        </label>
        <div className="relative">
          <Input
            id={`filter-${filter.key}`}
            type="text"
            value={currentValue || ""}
            onChange={(e) => onChange(e.target.value || null)}
            placeholder={filter.description || `Enter ${filter.label.toLowerCase()}`}
            className="h-10 w-full pr-8"
            disabled={disabled}
          />
          {currentValue && (
            <button
              onClick={() => onChange(null)}
              className="absolute inset-y-0 right-0 pr-2 flex items-center text-[#65676B] hover:text-[#171717]"
              aria-label={`Clear ${filter.label}`}
              disabled={disabled}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (filter.type === "date") {
    return (
      <div className="space-y-3">
        <label htmlFor={`filter-${filter.key}`} className="text-sm font-medium text-[#171717]">
          {filter.label}
        </label>
        <Input
          id={`filter-${filter.key}`}
          type="date"
          value={currentValue || ""}
          onChange={(e) => onChange(e.target.value || null)}
          disabled={disabled}
        />
        {filter.description && (
          <p className="text-xs text-[#65676B]">{filter.description}</p>
        )}
      </div>
    );
  }

  // 4. Number Range (Simplified to Single Input for now based on filters.ts)
  if (filter.type === "number-range") {
    return (
      <div className="space-y-3">
        <label htmlFor={`filter-${filter.key}`} className="text-sm font-medium text-[#171717]">
          {filter.label}
        </label>
        <Input
          id={`filter-${filter.key}`}
          type="number"
          value={currentValue || ""}
          onChange={(e) => onChange(e.target.value || null)}
          placeholder="0"
          className="h-10 w-full"
          disabled={disabled}
        />
      </div>
    );
  }

  // 5. Fallback for unsupported types (like location or date-range)
  // We render a note so we don't silently drop functionality.
  return (
    <div className="space-y-3">
      <label className="text-sm font-medium text-[#171717]">{filter.label}</label>
      <div className="text-xs text-[#65676B] bg-[#F2F4F7] p-2 rounded-sm border border-[#E4E6EB]">
        This filter type ({filter.type}) is coming soon.
      </div>
    </div>
  );
}