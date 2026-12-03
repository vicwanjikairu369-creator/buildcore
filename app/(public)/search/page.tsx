import { Metadata } from "next";
import Link from "next/link";
import { SearchX, ServerCrash, ShieldAlert } from "lucide-react";

import { 
  DISCOVERY_CATEGORIES, 
  DISCOVERY_CATEGORY_LABELS, 
  type DiscoveryCategory,
  type DiscoveryResult
} from "@/features/discovery/types";
import { discover } from "@/features/discovery/discovery-service";
import type { DiscoveryExecutionContext } from "@/features/discovery/data-access-types";
import { DISCOVERY_FILTERS_BY_CATEGORY } from "@/features/discovery/filters";
import { parseDiscoverySearchParams } from "@/features/discovery/search-params";
import { DiscoverySearch } from "@/components/discovery/DiscoverySearch";
import { DiscoveryFilterPanel } from "@/components/discovery/DiscoveryFilterPanel";
import { DiscoveryPagination } from "@/components/discovery/DiscoveryPagination";

// =============================================================================
// PAGE CONFIGURATION
// =============================================================================

export const metadata: Metadata = {
  title: "Search | BuildCore Solutions",
  description: "Discover services, professionals, suppliers, properties, projects, and courses across the BuildCore ecosystem.",
};

// Force dynamic rendering because we depend on search params
export const dynamic = "force-dynamic";

// =============================================================================
// TYPES
// =============================================================================

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    // Additional filters will be added here as the system grows
    [key: string]: string | string[] | undefined;
  }>;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default async function DiscoveryResultsPage({ searchParams }: SearchPageProps) {
  const resolvedParams = await searchParams;
  const parsedParams = parseDiscoverySearchParams({
    get(key) {
      const value = resolvedParams[key];
      return typeof value === "string"
        ? value
        : Array.isArray(value)
          ? value.join(",")
          : null;
    },
  });
  const query = parsedParams.params.query ?? "";
  const category = parsedParams.params.categories[0] ?? "services";
  const rawCursor = resolvedParams.cursor;
  const cursor = typeof rawCursor === "string" ? rawCursor : null;
  const invalidParameters =
    parsedParams.kind === "invalid"
      ? Object.values(parsedParams.fields).join(" ")
      : parsedParams.params.categories.length > 1
        ? "Search one category at a time. Choose a category to continue."
        : Array.isArray(rawCursor)
          ? "The cursor parameter must be provided only once."
          : null;
  const filters: Record<string, unknown> = query ? { query } : {};

  for (const definition of DISCOVERY_FILTERS_BY_CATEGORY[category]) {
    const value = resolvedParams[definition.key];
    if (typeof value === "string" || Array.isArray(value)) {
      filters[definition.key] = value;
    }
  }

  // ---------------------------------------------------------------------------
  // Execute Discovery (Server-Side)
  // ---------------------------------------------------------------------------
  
  const context: DiscoveryExecutionContext = {
    visibility: "public",
  };

  const result = invalidParameters
    ? null
    : await discover(
        {
          category,
          filters,
          sort: parsedParams.params.sort,
          pagination: {
            cursor,
            limit: parsedParams.params.pagination.limit,
          },
        },
        context
      );

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#171717] pb-24">
      <section className="bg-[#F2F4F7] border-b border-[#E4E6EB] pt-12 pb-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Discover</h1>
          <p className="text-[#65676B] mb-8 max-w-2xl">
            Search the entire BuildCore ecosystem. Find services, professionals, suppliers, 
            properties, projects, and courses from one place.
          </p>
          
          <DiscoverySearch 
            initialQuery={query} 
            initialCategory={category} 
          />
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="flex overflow-x-auto pb-4 mb-6 border-b border-[#E4E6EB] hide-scrollbar">
          <div className="flex space-x-2">
            {DISCOVERY_CATEGORIES.map((cat) => {
              const isActive = category === cat;
              const href = buildCategoryUrl(cat, query);
              
              return (
                <Link
                  key={cat}
                  href={href}
                  className={`whitespace-nowrap px-4 py-2 text-sm font-medium rounded-sm transition-colors ${
                    isActive 
                      ? "bg-[#171717] text-white" 
                      : "text-[#65676B] hover:bg-[#F2F4F7] hover:text-[#171717]"
                  }`}
                >
                  {DISCOVERY_CATEGORY_LABELS[cat]}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="mb-6">
          <h2 className="text-lg font-semibold">
            {query ? (
              <>Results for &quot;{query}&quot; in {DISCOVERY_CATEGORY_LABELS[category]}</>
            ) : (
              <>Browsing {DISCOVERY_CATEGORY_LABELS[category]}</>
            )}
          </h2>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside aria-label="Search filters">
            <DiscoveryFilterPanel category={category} />
          </aside>
          <section aria-label="Search results" aria-live="polite" className="min-w-0">
            {invalidParameters ? (
              <p role="alert" className="rounded-md border border-[#D92D20]/30 bg-[#D92D20]/5 p-4 text-sm text-[#A52118]">
                {invalidParameters}
              </p>
            ) : result && !result.ok ? (
              renderServiceError(result)
            ) : result?.ok && result.result.kind === "empty" ? (
              renderEmptyState(query, category)
            ) : result?.ok && result.result.kind === "success" ? (
              <>
                {result.warnings.length > 0 && (
                  <ul className="mb-4 space-y-1 text-sm text-[#65676B]" aria-label="Search notices">
                    {result.warnings.map((warning, index) => (
                      <li key={`${warning.code}-${warning.field}-${index}`}>{warning.message}</li>
                    ))}
                  </ul>
                )}
                {renderSuccessState(result.result)}
                <DiscoveryPagination meta={result.result.pagination} />
              </>
            ) : (
              renderServiceError({
                ok: false,
                kind: "error",
                code: "service-error",
                message: "An unexpected error occurred.",
                retryable: true,
                issues: [],
              })
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

// =============================================================================
// SUB-RENDERERS (Logic kept out of the main component)
// =============================================================================

function renderServiceError(result: Extract<Awaited<ReturnType<typeof discover>>, { ok: false }>) {
  if (result.kind === "unavailable") {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
        <ServerCrash className="h-12 w-12 text-[#E6A23C] mb-4" />
        <h3 className="text-xl font-semibold mb-2">Discovery is coming soon</h3>
        <p className="text-[#65676B] max-w-md">
          {result.message}
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-[#171717] hover:bg-black/[0.04]"
          >
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  // General service error (e.g., rate limited, bad query)
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <ShieldAlert className="h-12 w-12 text-red-500 mb-4" />
      <h3 className="text-xl font-semibold mb-2">Search failed</h3>
      <p className="text-[#65676B] max-w-md mb-6">
        {result.message}
      </p>
      {result.retryable && (
        <p className="text-sm text-[#65676B]">Please try again in a moment.</p>
      )}
    </div>
  );
}

function renderEmptyState(query: string, category: DiscoveryCategory) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <SearchX className="h-12 w-12 text-[#65676B] mb-4" />
      <h3 className="text-xl font-semibold mb-2">No results found</h3>
      <p className="text-[#65676B] max-w-md">
        {query 
          ? `We couldn't find any ${DISCOVERY_CATEGORY_LABELS[category].toLowerCase()} matching "${query}".`
          : `There are currently no ${DISCOVERY_CATEGORY_LABELS[category].toLowerCase()} available.`}
      </p>
      
      <div className="mt-8 flex gap-4">
        <Link
          href={`/search?category=${category}`}
          className="inline-flex h-10 items-center justify-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-[#171717] hover:bg-black/[0.04]"
        >
          Clear Search
        </Link>
      </div>
    </div>
  );
}

function renderSuccessState(
  result: Extract<DiscoveryResult, { kind: "success" }>
) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#65676B]">
        {result.items.length} {result.items.length === 1 ? "result" : "results"}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {result.items.map((item) => {
          const title = item.category === "professionals"
            ? item.displayName
            : item.title;
          const href =
            item.category === "services"
              ? `/services/${encodeURIComponent(item.id)}`
              : `/discover/${encodeURIComponent(item.category)}/${encodeURIComponent(item.id)}`;
          const location = item.location
            ? [item.location.city, item.location.country].filter(Boolean).join(", ")
            : null;

          return (
            <li key={`${item.category}:${item.id}`}>
              <Link
                href={href}
                className="block h-full rounded-md border border-[#E4E6EB] bg-white p-5 transition-colors hover:border-[#0866FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-[#65676B]">
                    {DISCOVERY_CATEGORY_LABELS[item.category]}
                  </span>
                  {item.category === "professionals" && item.verified && (
                    <span className="text-xs font-medium text-[#16834A]">Verified</span>
                  )}
                </div>
                <h3 className="text-lg font-semibold text-[#171717]">{title}</h3>
                {item.category === "professionals" && (
                  <p className="mt-1 text-sm font-medium text-[#65676B]">{item.titleLabel}</p>
                )}
                <p className="mt-2 line-clamp-3 text-sm text-[#65676B]">{item.description}</p>
                {location && (
                  <p className="mt-3 text-sm text-[#65676B]">{location}</p>
                )}
                <span className="mt-4 inline-block text-sm font-medium text-[#0866FF]">
                  View details
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// =============================================================================
// UTILITIES
// =============================================================================

function buildCategoryUrl(category: DiscoveryCategory, query: string): string {
  const params = new URLSearchParams();
  params.set("category", category);
  if (query) params.set("q", query);
  return `/search?${params.toString()}`;
}