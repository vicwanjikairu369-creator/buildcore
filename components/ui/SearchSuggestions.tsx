"use client";

import React, { useMemo, useId } from "react";

// --- Types ---
export type SuggestionItem = {
  id: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  supplementaryText?: string;
  disabled?: boolean;
};

export type SuggestionCategory = {
  category: string;
  items: SuggestionItem[];
};

type SearchSuggestionsProps = {
  /** Categorized suggestions */
  categories: SuggestionCategory[];
  /** The current search query, used for highlighting matching text */
  query: string;
  /** Callback when a suggestion is clicked */
  onSelect: (item: SuggestionItem) => void;
  /** True if suggestions are currently being fetched */
  loading?: boolean;
  /** True if the panel should be visible */
  visible?: boolean;
  /** The index of the currently highlighted item (managed by parent) */
  activeIndex?: number;
  /** Maximum number of items to show across all categories */
  maxItems?: number;
  /** Text to display when there are no results */
  emptyMessage?: string;
  /** Custom CSS classes */
  className?: string;
};

// --- Utilities ---
const highlightMatch = (text: string, query: string) => {
  if (!query || !query.trim()) return <span>{text}</span>;
  
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
  const parts = text.split(regex);

  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <span key={i} className="text-[#0866FF] font-semibold">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
};

export function SearchSuggestions({
  categories,
  query,
  onSelect,
  loading = false,
  visible = true,
  activeIndex = -1,
  maxItems = 10,
  emptyMessage = "No suggestions found.",
  className = "",
}: SearchSuggestionsProps) {
  const uniqueId = useId();

  // Flatten and limit the items for navigation indexing
  const flatItems = useMemo(() => {
    const items: SuggestionItem[] = [];
    let count = 0;
    for (const cat of categories) {
      for (const item of cat.items) {
        if (count >= maxItems) break;
        items.push(item);
        count++;
      }
      if (count >= maxItems) break;
    }
    return items;
  }, [categories, maxItems]);

  if (!visible) return null;

  return (
    <div
      className={`absolute z-50 w-full mt-1 bg-white border border-[#E4E6EB] rounded-md shadow-lg overflow-hidden ${className}`}
    >
      {/* Loading State */}
      {loading && (
        <div className="px-4 py-8 flex flex-col items-center justify-center gap-3" role="status" aria-live="polite">
          <svg className="w-6 h-6 animate-spin text-[#0866FF]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-sm text-[#65676B]">Searching...</span>
        </div>
      )}

      {/* Empty State */}
      {!loading && flatItems.length === 0 && (
        <div className="px-4 py-8 text-center" role="status">
          <svg className="w-8 h-8 mx-auto text-[#65676B] opacity-50 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <p className="text-sm font-medium text-[#171717]">{emptyMessage}</p>
          <p className="text-xs text-[#65676B] mt-1">Try different keywords or check your spelling.</p>
        </div>
      )}

      {/* Suggestions List */}
      {!loading && flatItems.length > 0 && (
        <div
          id={`${uniqueId}-listbox`}
          role="listbox"
          aria-label="Search suggestions"
          className="max-h-80 overflow-y-auto py-1"
        >
          {categories.map((cat) => {
            // Filter category items to respect maxItems globally
            const visibleItems = cat.items.filter((item) => flatItems.includes(item));
            if (visibleItems.length === 0) return null;

            return (
              <div key={cat.category} role="group" aria-labelledby={`${uniqueId}-cat-${cat.category}`}>
                <div
                  id={`${uniqueId}-cat-${cat.category}`}
                  className="px-3 py-1.5 text-xs font-semibold text-[#65676B] uppercase tracking-wider bg-[#F2F4F7]/50"
                >
                  {cat.category}
                </div>
                {visibleItems.map((item) => {
                  const globalIndex = flatItems.indexOf(item);
                  const isActive = globalIndex === activeIndex;

                  return (
                    <div
                      key={item.id}
                      id={`${uniqueId}-opt-${globalIndex}`}
                      role="option"
                      aria-selected={isActive}
                      aria-disabled={item.disabled}
                      onClick={() => !item.disabled && onSelect(item)}
                      onMouseEnter={() => {
                        // Optional: implement onHover callback to sync activeIndex
                      }}
                      className={`flex items-center justify-between px-3 py-2 text-sm cursor-pointer transition-colors
                        ${item.disabled ? "opacity-50 cursor-not-allowed text-[#65676B]" : "text-[#171717]"}
                        ${isActive && !item.disabled ? "bg-[#F2F4F7]" : "hover:bg-[#F2F4F7]/50"}
                      `}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        {item.icon && <span className="shrink-0 text-[#65676B]">{item.icon}</span>}
                        <div className="flex flex-col truncate">
                          <div className="font-medium truncate">
                            {highlightMatch(item.title, query)}
                          </div>
                          {item.description && (
                            <div className="text-xs text-[#65676B] truncate mt-0.5">
                              {item.description}
                            </div>
                          )}
                        </div>
                      </div>

                      {item.supplementaryText && (
                        <div className="shrink-0 ml-4 text-xs text-[#65676B] font-medium bg-[#F2F4F7] px-2 py-0.5 rounded">
                          {item.supplementaryText}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Hint */}
      {!loading && flatItems.length > 0 && (
        <div className="px-3 py-2 border-t border-[#E4E6EB] bg-[#F2F4F7]/30 flex items-center gap-3 text-[10px] text-[#65676B]">
          <span className="flex items-center gap-1">
            <kbd className="bg-white border border-[#E4E6EB] px-1 rounded">↑</kbd>
            <kbd className="bg-white border border-[#E4E6EB] px-1 rounded">↓</kbd>
            to navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="bg-white border border-[#E4E6EB] px-1 rounded">Enter</kbd>
            to select
          </span>
        </div>
      )}
    </div>
  );
}