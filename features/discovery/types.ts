// =============================================================================
// BUILDCORE SOLUTIONS — Universal Discovery Core Types
//
// Shared type foundation for the DISCOVER experience. Spans all 7 discovery
// categories under one consistent type system.
//
// Design principles:
//   1. Discriminated unions on `category` — TypeScript narrows correctly and
//      category-specific fields only exist on their own branch.
//   2. Cursor-based pagination — correct at scale, matches keyset pagination
//      patterns used with Supabase's range() + order().
//   3. Category-scoped filters — no 40-optional-field mega-interface.
//   4. Sort options encoded as data — validated at query time in the service
//      layer, not here.
//   5. No React, no Supabase, no external imports. Pure types + constants.
//   6. No hardcoded discovery records. No fake search implementations.
//
// What this file does NOT do (deferred to service/API layers):
//   * Fetch or query data.
//   * Validate runtime filter values.
//   * Provide sort implementation.
//   * Define API request/response shapes (belongs in features/discovery/api.ts).
//   * Provide React hooks or components.
//
// Established conventions followed:
//   * `as const` tuple + derived union (like USER_ROLES / UserRole).
//   * PascalCase for type names, UPPER_SNAKE_CASE for constants.
//   * `readonly` for immutable arrays.
//   * Discriminated union on `kind` or `status` for state (like ProfileServiceResult).
// =============================================================================

// =============================================================================
// A. DISCOVERY CATEGORIES
// =============================================================================
// The 7 categories BuildCore Discovery spans. Each maps to one or more of the
// eight divisions. Category values are stable identifiers — never renamed
// without a migration (they appear in URLs, filters, and analytics).

export const DISCOVERY_CATEGORIES = [
  "services",
  "professionals",
  "suppliers",
  "properties",
  "projects",
  "courses",
  "digital-solutions",
] as const;

export type DiscoveryCategory = (typeof DISCOVERY_CATEGORIES)[number];

/**
 * Display labels for each category. Record<DiscoveryCategory, string> forces
 * every category to ship with a label — you cannot add a category without one.
 */
export const DISCOVERY_CATEGORY_LABELS: Record<DiscoveryCategory, string> = {
  services: "Services",
  professionals: "Professionals",
  suppliers: "Suppliers",
  properties: "Properties",
  projects: "Projects",
  courses: "Courses",
  "digital-solutions": "Digital Solutions",
};

/**
 * Runtime guard — is a value a valid DiscoveryCategory?
 * Safe to call with unknown / untrusted input (e.g., URL query params).
 */
export function isDiscoveryCategory(
  value: unknown
): value is DiscoveryCategory {
  return (
    typeof value === "string" &&
    (DISCOVERY_CATEGORIES as readonly string[]).includes(value)
  );
}

/**
 * Normalizes an arbitrary input into a deduplicated, validated category array.
 * Invalid values are silently dropped — a malformed category in a URL should
 * not crash the discovery page.
 */
export function normalizeCategories(input: unknown): DiscoveryCategory[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<DiscoveryCategory>();
  for (const v of input) {
    if (isDiscoveryCategory(v)) seen.add(v);
  }
  return Array.from(seen);
}

// =============================================================================
// B. DISCOVERY ITEMS
// =============================================================================
// Every item shares a common shell (id, title, category, timestamps) but is
// represented as a discriminated union so category-specific fields are
// type-safe. Downstream code that switches on `item.category` gets
// automatically narrowed types.

/**
 * Shared fields present on every discovery item. Not exported as a union
 * member directly — used as a base for each per-category type below.
 */
interface DiscoveryItemBase {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly imageUrl: string | null;
  readonly location: DiscoveryLocation | null;
  readonly createdAt: string; // ISO 8601
  readonly updatedAt: string; // ISO 8601
}

/**
 * Structured location. Free-text locations produce unreliable filtering.
 */
export interface DiscoveryLocation {
  readonly country: string; // ISO 3166-1 alpha-2 when possible (e.g., "KE", "GB")
  readonly city: string | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
}

// ---- Per-category items ----

export interface ServiceDiscoveryItem extends DiscoveryItemBase {
  readonly category: "services";
  /** Which service division this belongs to. */
  readonly division:
    | "engineering"
    | "construction"
    | "digital-solutions"
    | "legal"
    | "other";
  /** Short category label, e.g. "Structural engineering". */
  readonly serviceType: string;
  /** Whether this service accepts direct enquiries. */
  readonly acceptsEnquiries: boolean;
  /** Pricing hint if disclosed (null = "contact for pricing"). */
  readonly priceFrom: number | null;
  readonly priceCurrency: string | null;
}

export interface ProfessionalDiscoveryItem extends DiscoveryItemBase {
  readonly category: "professionals";
  /** Professional's display name. */
  readonly displayName: string;
  /** Their professional title, e.g. "Structural Engineer". */
  readonly titleLabel: string;
  /** Credentials summary — is not a substitute for verification. */
  readonly credentials: readonly string[];
  /** Whether BuildCore has verified this professional's credentials. */
  readonly verified: boolean;
  /** Roles from the shared vocabulary (lib/auth/roles.ts). */
  readonly roles: readonly string[];
}

export interface SupplierDiscoveryItem extends DiscoveryItemBase {
  readonly category: "suppliers";
  /** Supplier's company name. */
  readonly companyName: string;
  /** Top-level categories they supply (e.g., ["cement", "steel"]). */
  readonly supplyCategories: readonly string[];
  /** Whether they deliver to the item's location. */
  readonly delivers: boolean;
}

export interface PropertyDiscoveryItem extends DiscoveryItemBase {
  readonly category: "properties";
  /** Property classification. */
  readonly propertyType: "residential" | "commercial" | "land";
  /** Listing type. */
  readonly listingType: "sale" | "rent";
  /** Price or monthly rent in the item's currency. */
  readonly price: number | null;
  readonly priceCurrency: string | null;
  /** Bedrooms — only meaningful for residential. */
  readonly bedrooms: number | null;
  /** Bathrooms — only meaningful for residential/commercial. */
  readonly bathrooms: number | null;
  /** Total floor area in square meters. */
  readonly areaSqm: number | null;
}

export interface ProjectDiscoveryItem extends DiscoveryItemBase {
  readonly category: "projects";
  /** Client or owner name if publicly disclosed. */
  readonly client: string | null;
  /** Which division delivered the project. */
  readonly division:
    | "engineering"
    | "construction"
    | "digital-solutions";
  /** Year completed, if disclosed. */
  readonly yearCompleted: number | null;
  /** Short list of tags (e.g., ["bridge", "highway"]). */
  readonly tags: readonly string[];
}

export interface CourseDiscoveryItem extends DiscoveryItemBase {
  readonly category: "courses";
  /** Instructor or institution name. */
  readonly instructor: string;
  /** Delivery format. */
  readonly format: "online" | "physical" | "hybrid";
  /** Duration in hours, or null when flexible. */
  readonly durationHours: number | null;
  /** Whether the course is currently accepting enrolment. */
  readonly enrolmentOpen: boolean;
  /** Pricing for the course. */
  readonly price: number | null;
  readonly priceCurrency: string | null;
}

export interface DigitalSolutionDiscoveryItem extends DiscoveryItemBase {
  readonly category: "digital-solutions";
  /** Category of solution, e.g. "web-development", "branding". */
  readonly solutionType: string;
  /** Whether this is a standardised package or a custom offering. */
  readonly isPackage: boolean;
  /** Starting price if fixed, null if custom quote. */
  readonly priceFrom: number | null;
  readonly priceCurrency: string | null;
}

/**
 * The full discovery item discriminated union. Downstream code should
 * switch on `item.category` to narrow to the correct type.
 */
export type DiscoveryItem =
  | ServiceDiscoveryItem
  | ProfessionalDiscoveryItem
  | SupplierDiscoveryItem
  | PropertyDiscoveryItem
  | ProjectDiscoveryItem
  | CourseDiscoveryItem
  | DigitalSolutionDiscoveryItem;

// =============================================================================
// C. SEARCH AND FILTERING
// =============================================================================
// Two query shapes:
//   * CategoryDiscoveryQuery — one category, category-specific filters.
//   * UniversalDiscoveryQuery — multiple categories, common filters only.

// ---- Common filters (apply across all categories) ----

export interface CommonDiscoveryFilters {
  /** Free-text search query. Empty/null = no keyword filter. */
  readonly query?: string;
  /** Structured location filter. */
  readonly location?: {
    readonly country?: string;
    readonly city?: string;
    /** Radius in km — only meaningful when lat/lng are set. */
    readonly radiusKm?: number;
    readonly latitude?: number;
    readonly longitude?: number;
  };
  /** Filter by creation date — only items created after this date. */
  readonly createdAfter?: string; // ISO 8601
}

// ---- Category-specific filters ----

export interface ServiceFilters extends CommonDiscoveryFilters {
  readonly division?: ServiceDiscoveryItem["division"];
  readonly acceptsEnquiries?: boolean;
  readonly maxPrice?: number;
}

export interface ProfessionalFilters extends CommonDiscoveryFilters {
  /** Only show verified professionals. */
  readonly verified?: boolean;
  /** Filter by required role (e.g., "professional" from UserRole). */
  readonly roles?: readonly string[];
}

export interface SupplierFilters extends CommonDiscoveryFilters {
  readonly supplyCategories?: readonly string[];
  readonly delivers?: boolean;
}

export interface PropertyFilters extends CommonDiscoveryFilters {
  readonly propertyType?: PropertyDiscoveryItem["propertyType"];
  readonly listingType?: PropertyDiscoveryItem["listingType"];
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly minBedrooms?: number;
  readonly minBathrooms?: number;
  readonly minAreaSqm?: number;
}

export interface ProjectFilters extends CommonDiscoveryFilters {
  readonly division?: ProjectDiscoveryItem["division"];
  readonly tags?: readonly string[];
  readonly minYearCompleted?: number;
}

export interface CourseFilters extends CommonDiscoveryFilters {
  readonly format?: CourseDiscoveryItem["format"];
  readonly enrolmentOpen?: boolean;
  readonly maxPrice?: number;
}

export interface DigitalSolutionFilters extends CommonDiscoveryFilters {
  readonly solutionType?: string;
  readonly isPackage?: boolean;
  readonly maxPriceFrom?: number;
}

// ---- Category-scoped query (discriminated union) ----

/**
 * Query one category with its specific filters. The `category` discriminator
 * ensures the caller can only pass filters that make sense for that category.
 */
export type CategoryDiscoveryQuery =
  | { readonly category: "services"; readonly filters: ServiceFilters }
  | {
      readonly category: "professionals";
      readonly filters: ProfessionalFilters;
    }
  | { readonly category: "suppliers"; readonly filters: SupplierFilters }
  | { readonly category: "properties"; readonly filters: PropertyFilters }
  | { readonly category: "projects"; readonly filters: ProjectFilters }
  | { readonly category: "courses"; readonly filters: CourseFilters }
  | {
      readonly category: "digital-solutions";
      readonly filters: DigitalSolutionFilters;
    };

/**
 * Query multiple categories with only common filters. Used for the universal
 * search bar at the top of the homepage.
 */
export interface UniversalDiscoveryQuery {
  /** Which categories to include. Empty array = all categories. */
  readonly categories: readonly DiscoveryCategory[];
  readonly filters: CommonDiscoveryFilters;
  readonly sort: DiscoverySortOption;
  readonly page: PaginationRequest;
}

// =============================================================================
// D. PAGINATION
// =============================================================================
// Cursor-based pagination. Matches Supabase's `.range()` and keyset pagination
// pattern. Does not break when items are inserted between page loads.

/**
 * Cursor-based pagination request. `cursor` is an opaque string produced by
 * the service layer — it might be a base64-encoded (created_at, id) pair, or
 * any other scheme. Clients should never construct it manually.
 *
 * `null` cursor = first page.
 */
export interface PaginationRequest {
  readonly cursor: string | null;
  /** Page size. Services may cap this (e.g., max 50, default 20). */
  readonly limit: number;
}

/**
 * Pagination metadata returned with every discovery result.
 */
export interface PaginationMeta {
  /** Cursor for the next page. Null when no more results exist. */
  readonly nextCursor: string | null;
  /** True when the current page is the last page. */
  readonly isLastPage: boolean;
  /**
   * Total result count, when cheaply available. Often null for cursor-based
   * pagination because counting the total is expensive at scale. UIs should
   * handle both cases.
   */
  readonly totalCount: number | null;
  /** The limit that was actually applied (may be less than requested). */
  readonly appliedLimit: number;
}

// =============================================================================
// E. DISCOVERY RESULTS
// =============================================================================

/**
 * Discriminated union for discovery results. Distinguishes successful results
 * from failures, so callers can pattern-match without try/catch.
 */
export type DiscoveryResult =
  | DiscoverySuccess
  | DiscoveryError
  | DiscoveryEmpty;

export interface DiscoverySuccess {
  readonly kind: "success";
  readonly items: readonly DiscoveryItem[];
  readonly pagination: PaginationMeta;
  /** Echo of the filters that were applied. Useful for UI state. */
  readonly appliedFilters: CommonDiscoveryFilters;
  /** Echo of the sort that was applied. */
  readonly appliedSort: DiscoverySortOption;
}

export interface DiscoveryEmpty {
  readonly kind: "empty";
  readonly pagination: PaginationMeta;
  readonly appliedFilters: CommonDiscoveryFilters;
  readonly appliedSort: DiscoverySortOption;
  /** Why is it empty? Helps the UI show the right empty state. */
  readonly reason: "no-results" | "no-categories-selected";
}

export interface DiscoveryError {
  readonly kind: "error";
  readonly code:
    | "invalid-query"
    | "unauthorized"
    | "rate-limited"
    | "service-error";
  readonly message: string;
}

// =============================================================================
// F. SORTING
// =============================================================================
// Sort keys are typed. Not all keys are valid for all categories. The helper
// below encodes compatibility as data — the service layer enforces it before
// hitting the database.

export const DISCOVERY_SORT_OPTIONS = [
  "relevance",
  "newest",
  "oldest",
  "alphabetical",
  "price-asc",
  "price-desc",
  "popularity",
  "duration-asc",
] as const;

export type DiscoverySortOption = (typeof DISCOVERY_SORT_OPTIONS)[number];

/**
 * Display labels for sort options.
 */
export const DISCOVERY_SORT_LABELS: Record<DiscoverySortOption, string> = {
  relevance: "Relevance",
  newest: "Newest",
  oldest: "Oldest",
  alphabetical: "A–Z",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  popularity: "Most popular",
  "duration-asc": "Shortest first",
};

/**
 * Per-category valid sort options. Service layer should reject queries where
 * `sort` is not in this list for the given category. Encoded as data so this
 * file remains framework-independent.
 */
export const VALID_SORTS_BY_CATEGORY: Record<
  DiscoveryCategory,
  readonly DiscoverySortOption[]
> = {
  services: ["relevance", "newest", "price-asc", "price-desc"],
  professionals: ["relevance", "newest", "alphabetical"],
  suppliers: ["relevance", "newest", "alphabetical"],
  properties: ["relevance", "newest", "price-asc", "price-desc"],
  projects: ["relevance", "newest", "oldest"],
  courses: ["relevance", "newest", "popularity", "duration-asc"],
  "digital-solutions": ["relevance", "newest", "price-asc", "price-desc"],
};

/**
 * Runtime guard: is the sort option valid for the given category?
 * Pure function — no I/O, no side effects.
 */
export function isValidSort(
  category: DiscoveryCategory,
  sort: unknown
): sort is DiscoverySortOption {
  return (
    typeof sort === "string" &&
    (DISCOVERY_SORT_OPTIONS as readonly string[]).includes(sort) &&
    VALID_SORTS_BY_CATEGORY[category].includes(sort as DiscoverySortOption)
  );
}

// =============================================================================
// TYPE GUARDS
// =============================================================================
// Narrowing helpers for the DiscoveryItem union. Downstream code can branch
// on `item.category === 'properties'` and TypeScript will narrow automatically
// (because of the discriminated union). These guards are for cases where an
// `unknown` value needs narrowing.

/**
 * Narrows an unknown value to ServiceDiscoveryItem.
 */
export function isServiceItem(
  item: DiscoveryItem
): item is ServiceDiscoveryItem {
  return item.category === "services";
}

export function isProfessionalItem(
  item: DiscoveryItem
): item is ProfessionalDiscoveryItem {
  return item.category === "professionals";
}

export function isSupplierItem(
  item: DiscoveryItem
): item is SupplierDiscoveryItem {
  return item.category === "suppliers";
}

export function isPropertyItem(
  item: DiscoveryItem
): item is PropertyDiscoveryItem {
  return item.category === "properties";
}

export function isProjectItem(
  item: DiscoveryItem
): item is ProjectDiscoveryItem {
  return item.category === "projects";
}

export function isCourseItem(
  item: DiscoveryItem
): item is CourseDiscoveryItem {
  return item.category === "courses";
}

export function isDigitalSolutionItem(
  item: DiscoveryItem
): item is DigitalSolutionDiscoveryItem {
  return item.category === "digital-solutions";
}