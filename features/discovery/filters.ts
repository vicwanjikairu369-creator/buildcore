// =============================================================================
// BUILDCORE SOLUTIONS — Discovery Filter Configuration
//
// Central metadata for the DISCOVER experience. Describes WHAT filters are
// available per category, HOW they should be presented, and what options
// they offer.
//
// This file is DATA. It does not render UI, does not execute queries, and
// does not validate filter values. It is the single source of truth that
// UI components and service layers consume.
//
// Relationship to File 152 (types.ts):
//   * File 152 defines filter SHAPES (TypeScript interfaces): what fields
//     a ServiceFilters/PropertyFilters object can contain.
//   * This file defines filter METADATA: labels, input types, options,
//     presentation hints.
//   * They are complementary. No duplication.
//
// Relationship to File 153 (search-params.ts):
//   * File 153 parses/serializes URL parameters.
//   * This file describes the filter controls that build those URLs.
//
// Design principles:
//   1. Exhaustive by category: Record<DiscoveryCategory, ...> forces every
//      category to have a filter configuration. Adding a new category to
//      File 152 without updating this file is a compile error.
//   2. No fabricated options: every static option list comes from a real
//      enum value in File 152 or BuildCore's actual business vocabulary.
//   3. Dynamic options marked clearly: filters whose options depend on
//      database content set `dynamic: true` and offer no static options.
//   4. Shared filters defined once, referenced many: location, availability,
//      date-added appear in multiple categories but are only written once.
//
// BLOCKERS (reported):
//   BC-DISCOVERY-09 — No i18n system yet. Labels are English-only strings.
//                     Translation deferred until i18n infrastructure exists.
//   BC-DISCOVERY-10 — Dynamic options (e.g., supplier supply categories)
//                     require a separate lookup endpoint. Not implemented.
//
// Palette: no colors used in this file — it is pure data.
// =============================================================================

import {
  type DiscoveryCategory,
  type DiscoverySortOption,
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_LABELS,
} from "./types";

// =============================================================================
// FILTER DEFINITION TYPES
// =============================================================================

/**
 * The kind of input control the filter requires. UI components render a
 * control based on this discriminator.
 */
export type FilterType =
  | "text"          // free-form single-line text
  | "select"        // single-select dropdown
  | "multiselect"   // multi-select (checkbox list or token input)
  | "boolean"       // checkbox / toggle
  | "number-range"  // min/max numeric inputs
  | "date"          // single ISO date
  | "date-range"    // start/end date inputs
  | "location";     // location keyword or structured picker

/**
 * An option for select / multiselect filters.
 * `value` is the actual filter value sent to the service layer.
 * `label` is what the user sees.
 */
export interface FilterOption {
  readonly value: string;
  readonly label: string;
}

/**
 * One filter definition. `key` must match a key on the corresponding
 * category filter interface (File 152). This is not statically enforced
 * by TypeScript — it's a documentation convention. The service layer
 * validates at runtime.
 */
export interface FilterDefinition {
  /** Field name — must match a key in the category's filter interface. */
  readonly key: string;
  /** Human-readable label (English only for now — see BC-DISCOVERY-09). */
  readonly label: string;
  /** Optional short description shown below or beside the filter. */
  readonly description?: string;
  /** The UI control type. */
  readonly type: FilterType;
  /**
   * Static options for select / multiselect filters.
   * Empty or undefined when `dynamic: true`.
   */
  readonly options?: readonly FilterOption[];
  /**
   * True when options must be fetched from the database at runtime
   * (e.g., supplier supply categories, professional roles).
   * When true, `options` is ignored by UI and a lookup endpoint is used.
   */
  readonly dynamic?: boolean;
  /**
   * Default value the filter initializes with. Must be a string for
   * consistency with URL serialization (File 153). Number-range and
   * date-range filters accept `{ min, max }` objects — but those are
   * not serialized as defaults here (see BC-DISCOVERY-08 in File 153).
   */
  readonly defaultValue?: string;
}

// =============================================================================
// SHARED FILTERS
// =============================================================================
// Defined once, referenced by multiple category configurations.

const LOCATION_FILTER: FilterDefinition = {
  key: "location",
  label: "Location",
  description: "Filter by country or city.",
  type: "location",
};

const CREATED_AFTER_FILTER: FilterDefinition = {
  key: "createdAfter",
  label: "Added since",
  description: "Only show listings created after this date.",
  type: "date",
};

// =============================================================================
// CATEGORY-SPECIFIC FILTERS
// =============================================================================

// ---- Services ----

const SERVICE_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "division",
    label: "Division",
    description: "Which BuildCore division offers this service.",
    type: "select",
    options: [
      { value: "engineering", label: "Engineering" },
      { value: "construction", label: "Construction" },
      { value: "digital-solutions", label: "Digital Solutions" },
      { value: "legal", label: "Legal" },
    ],
  },
  {
    key: "acceptsEnquiries",
    label: "Accepts enquiries",
    description: "Only services currently accepting enquiries.",
    type: "boolean",
  },
  {
    key: "maxPrice",
    label: "Maximum price",
    description: "Filter to services priced at or below this amount.",
    type: "number-range",
  },
];

// ---- Professionals ----

const PROFESSIONAL_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "verified",
    label: "Verified only",
    description: "Only professionals whose credentials BuildCore has verified.",
    type: "boolean",
  },
  {
    key: "roles",
    label: "Role",
    description: "Filter by professional role.",
    type: "multiselect",
    // Options fetched from lib/auth/roles.ts at render time.
    // Marked dynamic because the list may grow and roles are defined
    // in a shared vocabulary that this file should not duplicate.
    dynamic: true,
  },
];

// ---- Suppliers ----

const SUPPLIER_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "supplyCategories",
    label: "Supply category",
    description: "What the supplier offers.",
    type: "multiselect",
    // Options depend on the supplier catalogue — fetched at runtime.
    dynamic: true,
  },
  {
    key: "delivers",
    label: "Delivers to my area",
    description: "Only suppliers who deliver to the location you entered.",
    type: "boolean",
  },
];

// ---- Properties ----

const PROPERTY_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "propertyType",
    label: "Property type",
    type: "select",
    options: [
      { value: "residential", label: "Residential" },
      { value: "commercial", label: "Commercial" },
      { value: "land", label: "Land" },
    ],
  },
  {
    key: "listingType",
    label: "For",
    type: "select",
    options: [
      { value: "sale", label: "Sale" },
      { value: "rent", label: "Rent" },
    ],
  },
  {
    key: "priceRange",
    label: "Price",
    description: "Set a minimum and maximum price.",
    type: "number-range",
  },
  {
    key: "minBedrooms",
    label: "Minimum bedrooms",
    type: "select",
    options: [
      { value: "1", label: "1+" },
      { value: "2", label: "2+" },
      { value: "3", label: "3+" },
      { value: "4", label: "4+" },
      { value: "5", label: "5+" },
    ],
  },
  {
    key: "minBathrooms",
    label: "Minimum bathrooms",
    type: "select",
    options: [
      { value: "1", label: "1+" },
      { value: "2", label: "2+" },
      { value: "3", label: "3+" },
      { value: "4", label: "4+" },
    ],
  },
  {
    key: "minAreaSqm",
    label: "Minimum area",
    description: "Minimum floor area in square metres.",
    type: "number-range",
  },
];

// ---- Projects ----

const PROJECT_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "division",
    label: "Division",
    type: "select",
    options: [
      { value: "engineering", label: "Engineering" },
      { value: "construction", label: "Construction" },
      { value: "digital-solutions", label: "Digital Solutions" },
    ],
  },
  {
    key: "tags",
    label: "Tags",
    description: "Filter by project tags.",
    type: "multiselect",
    // Tags are free-form in the schema — fetched from real data at runtime.
    dynamic: true,
  },
  {
    key: "minYearCompleted",
    label: "Completed since",
    description: "Only projects completed in or after this year.",
    type: "number-range",
  },
];

// ---- Courses ----

const COURSE_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "format",
    label: "Format",
    type: "select",
    options: [
      { value: "online", label: "Online" },
      { value: "physical", label: "In person" },
      { value: "hybrid", label: "Hybrid" },
    ],
  },
  {
    key: "enrolmentOpen",
    label: "Currently enrolling",
    description: "Only courses accepting new students.",
    type: "boolean",
  },
  {
    key: "maxPrice",
    label: "Maximum price",
    type: "number-range",
  },
];

// ---- Digital Solutions ----

const DIGITAL_SOLUTION_FILTERS: readonly FilterDefinition[] = [
  LOCATION_FILTER,
  CREATED_AFTER_FILTER,
  {
    key: "solutionType",
    label: "Solution type",
    description: "What kind of digital service.",
    type: "multiselect",
    // Categories depend on the live catalogue — fetched at runtime.
    dynamic: true,
  },
  {
    key: "isPackage",
    label: "Standard packages only",
    description: "Only show fixed-price packages, not custom offerings.",
    type: "boolean",
  },
  {
    key: "maxPriceFrom",
    label: "Starting price at most",
    type: "number-range",
  },
];

// =============================================================================
// CATEGORY → FILTERS MAPPING
// =============================================================================
// Record<DiscoveryCategory, ...> forces every category to have a
// configuration. Adding a new category to File 152 without updating this
// map is a compile error.

export const DISCOVERY_FILTERS_BY_CATEGORY: Record<
  DiscoveryCategory,
  readonly FilterDefinition[]
> = {
  services: SERVICE_FILTERS,
  professionals: PROFESSIONAL_FILTERS,
  suppliers: SUPPLIER_FILTERS,
  properties: PROPERTY_FILTERS,
  projects: PROJECT_FILTERS,
  courses: COURSE_FILTERS,
  "digital-solutions": DIGITAL_SOLUTION_FILTERS,
};

// =============================================================================
// FILTER LOOKUP
// =============================================================================

export interface FilterLookupOk {
  readonly kind: "ok";
  readonly category: DiscoveryCategory;
  readonly label: string;
  readonly filters: readonly FilterDefinition[];
}

export interface FilterLookupInvalid {
  readonly kind: "invalid";
  readonly requested: string;
  readonly message: string;
}

export type FilterLookupResult = FilterLookupOk | FilterLookupInvalid;

/**
 * Retrieves the filter configuration for a given category.
 * Handles invalid / unsupported categories safely — returns
 * `{ kind: 'invalid' }` rather than throwing.
 */
export function getFiltersForCategory(
  category: string
): FilterLookupResult {
  // Type-narrow using File 152's guard.
  if (!(DISCOVERY_CATEGORIES as readonly string[]).includes(category)) {
    return {
      kind: "invalid",
      requested: category,
      message: `Unknown discovery category "${category}".`,
    };
  }

  const typed = category as DiscoveryCategory;
  return {
    kind: "ok",
    category: typed,
    label: DISCOVERY_CATEGORY_LABELS[typed],
    filters: DISCOVERY_FILTERS_BY_CATEGORY[typed],
  };
}

/**
 * Validates that all statically-declared filter keys in a category
 * configuration are unique. Returns the offending key if any duplicates
 * are found, or null if all are unique.
 *
 * This is a compile-time-adjacent invariant enforced at runtime — useful
 * for a test suite. Not called by production code (which trusts the
 * static configuration), but exported for verification.
 */
export function findDuplicateFilterKey(
  category: DiscoveryCategory
): string | null {
  const seen = new Set<string>();
  for (const filter of DISCOVERY_FILTERS_BY_CATEGORY[category]) {
    if (seen.has(filter.key)) return filter.key;
    seen.add(filter.key);
  }
  return null;
}

// =============================================================================
// SORT OPTIONS PER CATEGORY (for UI consumption)
// =============================================================================
// File 152 exports DISCOVERY_SORT_OPTIONS (all possible) and
// VALID_SORTS_BY_CATEGORY (compatibility map). This file provides a small
// helper that produces UI-ready sort options for a category.

export interface SortOptionLabel {
  readonly value: DiscoverySortOption;
  readonly label: string;
}

const SORT_LABELS: Record<DiscoverySortOption, string> = {
  relevance: "Relevance",
  newest: "Newest",
  oldest: "Oldest",
  alphabetical: "A–Z",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  popularity: "Most popular",
  "duration-asc": "Shortest first",
};

// Imported lazily to avoid circular type-only concerns.
// VALID_SORTS_BY_CATEGORY is a value export from File 152.
import { VALID_SORTS_BY_CATEGORY } from "./types";

/**
 * Returns UI-ready sort options for the given category.
 * Always returns at least one option (every category has `relevance`).
 */
export function getSortOptionsForCategory(
  category: DiscoveryCategory
): readonly SortOptionLabel[] {
  return VALID_SORTS_BY_CATEGORY[category].map((s) => ({
    value: s,
    label: SORT_LABELS[s],
  }));
}