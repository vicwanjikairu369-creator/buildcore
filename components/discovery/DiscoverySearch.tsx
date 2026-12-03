"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Universal Discovery Search Bar
//
// A reusable, accessible search component that allows visitors to search
// across all BuildCore divisions.
//
// IMPORTANT: Navigating from this component goes to `/search`. As of the
// current phase, `app/(public)/search/page.tsx` has not been built yet.
// Submitting a search will currently result in a 404 until that page exists.
// =============================================================================

import { useState, useRef, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react"; // Assuming Lucide React is installed
import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_LABELS,
  isDiscoveryCategory,
  type DiscoveryCategory,
} from "@/features/discovery/types";

// We assume these exist based on standard project scaffolding.
// If your UI library differs, adjust the import paths and prop names.
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useTranslation } from "@/lib/i18n/use-locale";

interface DiscoverySearchProps {
  /** The initial category to search. */
  initialCategory?: DiscoveryCategory;
  /** 
   * The initial search query to display. 
   */
  initialQuery?: string;
  /**
   * Optional className to allow parent components to adjust margins/layout.
   */
  className?: string;
}

export function DiscoverySearch({
  initialCategory = "services",
  initialQuery = "",
  className = "",
}: DiscoverySearchProps) {
  const { locale, t } = useTranslation();
  const router = useRouter();
  
  // State
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<DiscoveryCategory>(initialCategory);
  const [isNavigating, setIsNavigating] = useState(false);
  
  // Ref for autofocusing the clear button or input if needed
  const inputRef = useRef<HTMLInputElement>(null);

  // Synchronize state if initial props change (e.g., navigating back)
  useEffect(() => {
    setQuery(initialQuery);
    setCategory(initialCategory);
  }, [initialQuery, initialCategory]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    
    if (isNavigating) return;
    setIsNavigating(true);

    // 1. Normalize the query (trim whitespace)
    const normalizedQuery = query.trim();
    
    // 2. Build URLSearchParams
    const params = new URLSearchParams();
    
    params.set("category", category);
    
    // Only append query if it's not empty
    if (normalizedQuery.length > 0) {
      params.set("q", normalizedQuery);
    }

    // 3. Navigate to the discovery search results page
    // NOTE: This page does not exist yet. See file header comments.
    const targetUrl = `/${locale}/search${params.toString() ? `?${params.toString()}` : ""}`;
    
    router.push(targetUrl);
    
    // Reset navigating state after a short delay (Next.js handles the actual route change)
    setTimeout(() => setIsNavigating(false), 1000);
  };

  const handleClear = () => {
    setQuery("");
    inputRef.current?.focus();
  };

  return (
    <div className={`w-full max-w-4xl mx-auto ${className}`}>
      <form 
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row items-stretch gap-2 p-1.5 bg-white border border-[#E4E6EB] rounded-md shadow-sm"
      >
        {/* Category Selector */}
        <div className="relative flex-shrink-0">
          <label htmlFor="search-category" className="sr-only">
            {t("accessibility.selectLanguage")}
          </label>
          <select
            id="search-category"
            value={category}
            onChange={(e) => {
              if (isDiscoveryCategory(e.target.value)) {
                setCategory(e.target.value);
              }
            }}
            className="h-11 w-full sm:w-40 appearance-none bg-[#F2F4F7] hover:bg-[#E4E6EB] text-[#171717] text-sm font-medium rounded-sm px-3 pr-8 border-none focus:ring-2 focus:ring-[#0866FF] focus:outline-none transition-colors cursor-pointer"
          >
            {DISCOVERY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {DISCOVERY_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
          {/* Custom chevron for select */}
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[#65676B]">
            <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20">
              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
            </svg>
          </div>
        </div>

        {/* Divider (Desktop only) */}
        <div className="hidden sm:block w-px bg-[#E4E6EB] my-1" aria-hidden="true" />

        {/* Search Input Area */}
        <div className="relative flex-grow flex items-center">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-[#65676B]" aria-hidden="true" />
          </div>
          
          <label htmlFor="search-input" className="sr-only">
            Search BuildCore
          </label>
          <Input
            id="search-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("services.search")}
            className="h-11 w-full pl-10 pr-10 border-none bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 text-[#171717] placeholder:text-[#65676B] text-base"
          />
          
          {/* Clear Button */}
          {query.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#65676B] hover:text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#0866FF] rounded-sm transition-colors"
              aria-label="Clear search"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex-shrink-0">
          <Button
            type="submit"
            disabled={isNavigating}
            className="h-11 w-full sm:w-auto px-6 bg-[#0866FF] hover:bg-blue-700 text-white font-medium rounded-sm transition-colors"
          >
            {isNavigating ? "Searching..." : "Search"}
          </Button>
        </div>
      </form>
    </div>
  );
}