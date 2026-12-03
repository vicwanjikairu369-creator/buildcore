import React from "react";
import Link from "next/link";

// --- Types ---
export type BreadcrumbItem = {
  /** Display label */
  label: string;
  /** Destination URL (internal or external) */
  href?: string;
  /** Optional icon rendered before the label */
  icon?: React.ReactNode;
  /** Force this item to be treated as the current page */
  isCurrent?: boolean;
};

type BreadcrumbProps = {
  items: BreadcrumbItem[];
  /** Custom separator (default: chevron icon) */
  separator?: React.ReactNode;
  /** Accessible label for the nav landmark */
  ariaLabel?: string;
  /** Custom class for the wrapper */
  className?: string;
};

// --- Default Separator (chevron) ---
const DefaultSeparator = () => (
  <svg
    className="w-3.5 h-3.5 text-[#65676B] shrink-0"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2}
    aria-hidden="true"
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

// --- Helper: determine if a path is external ---
const isExternal = (href?: string): boolean => {
  if (!href) return false;
  return /^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:");
};

export function Breadcrumb({
  items,
  separator,
  ariaLabel = "Breadcrumb",
  className = "",
}: BreadcrumbProps) {
  if (items.length === 0) return null;

  // Determine which item is the current page:
  // 1. Explicit isCurrent flag (first match wins)
  // 2. Otherwise, the last item
  const explicitCurrentIndex = items.findIndex((item) => item.isCurrent === true);
  const currentIndex =
    explicitCurrentIndex !== -1 ? explicitCurrentIndex : items.length - 1;

  return (
    <nav aria-label={ariaLabel} className={`w-full ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        {items.map((item, index) => {
          const isCurrent = index === currentIndex;
          const isLast = index === items.length - 1;

          // --- Current page (not clickable) ---
          if (isCurrent) {
            return (
              <li key={`${item.label}-${index}`} className="flex items-center gap-1.5 min-w-0">
                {item.icon && (
                  <span className="shrink-0 text-[#65676B]" aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span
                  aria-current="page"
                  className="font-semibold text-[#171717] truncate max-w-[200px] sm:max-w-none"
                  title={item.label}
                >
                  {item.label}
                </span>
              </li>
            );
          }

          // --- Ancestor (clickable) ---
          const showAsLink = !!item.href;
          const linkClass =
            "text-[#65676B] hover:text-[#0866FF] hover:underline truncate max-w-[200px] sm:max-w-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 rounded";

          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1.5 min-w-0">
              {item.icon && (
                <span className="shrink-0 text-[#65676B]" aria-hidden="true">
                  {item.icon}
                </span>
              )}

              {showAsLink ? (
                isExternal(item.href) ? (
                  <a
                    href={item.href}
                    className={linkClass}
                    title={item.label}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link href={item.href!} className={linkClass} title={item.label}>
                    {item.label}
                  </Link>
                )
              ) : (
                <span className="text-[#65676B] truncate" title={item.label}>
                  {item.label}
                </span>
              )}

              {/* Separator (not rendered after the last item) */}
              {!isLast && (
                <span className="shrink-0" aria-hidden="true">
                  {separator ?? <DefaultSeparator />}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}