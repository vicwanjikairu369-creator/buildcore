// =============================================================================
// BUILDCORE SOLUTIONS — Universal Discovery Query Builder
//
// Transforms validated discovery input into a structured, immutable query
// representation. Does NOT execute queries, does NOT touch the database,
// does NOT know about SQL or Supabase.
//
// The output of this module is the input to the (future) discovery
// data-access layer, which is responsible for:
//   * Mapping to actual database columns.
//   * Enforcing row-level security and permissions.
//   * Executing the query.
//   * Returning results.
//
// Design principles:
//   1. Deterministic: same input → same output. No timestamps, no IDs.
//   2. Category-aware: filter keys are validated against the category's
//      definitions before the query is built. Unsupported filters are
//      dropped silently (documented in `droppedFilters`).
//   3. No guessing: searchable fields per category come from a config
//      boundary (SEARCHABLE_FIELDS_BY_CATEGORY), not from invented column
//      names. Categories with empty config must be handled by the
//      execution layer.
//   4. No SQL: the builder never constructs query strings. All values are
//      passed to the execution layer as structured data.
//   5. Immutable: the output object is deeply frozen. Callers cannot
//      mutate it and pass it downstream expecting it to still be valid.
//
// Relationship to other files:
//   * types.ts           — source of DiscoveryCategory, sort options, pagination
//   * filters.ts         — source of per-category filter metadata
//   * filter-validation.ts — validates raw filter input before it reaches here
//   * This file          — assembles a query envelope for the execution layer
//
// BLOCKERS (reported):
//   Searchable fields are configured for public professional display names.
//   Other categories remain empty until their verified schemas and access
//   paths are implemented.
//   BC-DISCOVERY-14 — Relevance and location-based sorting are accepted as
//                     inputs but NOT implemented here. The execution layer
//                     is responsible for relevance scoring and geospatial
//                     ordering.
// =============================================================================

import type {
  DiscoveryCategory,
  DiscoverySortOption,
  PaginationRequest,
} from "./types";
import { VALID_SORTS_BY_CATEGORY } from "./types";
import { DISCOVERY_FILTERS_BY_CATEGORY } from "./filters";
import {
  type FilterValidationResult,
  type FilterValidationOutcome,
  stripUnsupportedFilters,
} from "./filter-validation";

// =============================================================================
// CONFIGURATION BOUNDARY — SEARCHABLE FIELDS
// =============================================================================
// Describes WHICH logical fields in each category the keyword search should
// target. This is a CONFIGURATION boundary, not a database schema.
//
// The execution layer translates these logical names into real column
// references. Categories with an empty array do not support keyword search.

/**
 * A logical field that keyword search can target. The `weight` is a hint for
 * relevance ranking (higher = more important). Not currently used by the
 * query builder — reserved for the execution layer.
 */
export interface SearchFieldConfig {
  readonly field: string;
  readonly weight?: number;
}

/**
 * Per-category searchable fields.
 *
 * Empty arrays signal categories whose searchable columns are not backed by a
 * verified data source yet.
 *
 * See BC-DISCOVERY-13.
 */
export const SEARCHABLE_FIELDS_BY_CATEGORY: Record<
  DiscoveryCategory,
  readonly SearchFieldConfig[]
> = {
  services: [{ field: "title", weight: 1 }],
  professionals: [
    { field: "display_name", weight: 1 },
  ],
  suppliers: [{ field: "title", weight: 1 }],
  properties: [{ field: "title", weight: 1 }],
  projects: [{ field: "title", weight: 1 }],
  courses: [{ field: "title", weight: 1 }],
  "digital-solutions": [{ field: "title", weight: 1 }],
};

// =============================================================================
// LIMITS
// =============================================================================

/** Default page size when the caller doesn't specify one. */
const DEFAULT_LIMIT = 20;

/**
 * Maximum page size. Prevents accidental DoS via a URL with `?limit=10000`.
 * A URL with a larger limit is silently clamped.
 */
const MAX_LIMIT = 50;

/** Maximum length of the keyword query. */
const MAX_QUERY_LENGTH = 200;

// =============================================================================
// QUERY REPRESENTATION
// =============================================================================

/**
 * The location envelope preserved from CommonDiscoveryFilters. Re-declared
 * here so the query output is self-contained (a downstream consumer doesn't
 * need to import from types.ts just to read a location).
 */
export interface QueryLocation {
  readonly country?: string;
  readonly city?: string;
  readonly radiusKm?: number;
  readonly latitude?: number;
  readonly longitude?: number;
}

/**
 * Normalised sort + pagination, ready for the execution layer.
 */
export interface QuerySort {
  readonly field: DiscoverySortOption;
  /**
   * Direction is derived from the sort option:
   *   * "newest" | "price-desc" | "duration-desc" → "desc"
   *   * "oldest" | "price-asc" | "duration-asc" | "alphabetical" | "relevance" → "asc"
   * Encoded so the execution layer doesn't have to re-derive it.
   */
  readonly direction: "asc" | "desc";
}

export interface QueryPagination {
  readonly cursor: string | null;
  readonly limit: number;
}

/**
 * Category-agnostic query envelope. The `filters` field is a
 * `Record<string, unknown>` because the concrete filter type depends on the
 * category. The execution layer is expected to narrow by `category` and cast
 * the filters to the correct interface from types.ts (e.g., PropertyFilters).
 */
export interface DiscoveryQuery {
  readonly category: DiscoveryCategory;
  /**
   * Normalised keyword — trimmed, whitespace-collapsed, empty string if none.
   * Empty string means "no keyword filter".
   */
  readonly query: string;
  /** Whether keyword filtering is supported for this category. */
  readonly keywordSupported: boolean;
  /**
   * Validated, category-scoped filters. Unsupported filter keys are excluded.
   * The concrete type depends on `category`.
   */
  readonly filters: Readonly<Record<string, unknown>>;
  /** Structured location filter, if provided. */
  readonly location: QueryLocation | null;
  /** Creation-date lower bound, ISO 8601 string, or null. */
  readonly createdAfter: string | null;
  /** Normalised sort. */
  readonly sort: QuerySort;
  /** Normalised pagination. */
  readonly pagination: QueryPagination;
  /**
   * Filter keys that were present in the input but not supported by the
   * category. Preserved for observability / UI feedback — the UI may want
   * to tell the user "we ignored X filter."
   */
  readonly droppedFilters: readonly string[];
}

// =============================================================================
// RESULT TYPES
// =============================================================================

export interface QueryBuildSuccess {
  readonly kind: "ok";
  readonly query: DiscoveryQuery;
}

export interface QueryBuildInvalidCategory {
  readonly kind: "invalid-category";
  readonly requested: string;
  readonly message: string;
}

export interface QueryBuildInvalidSort {
  readonly kind: "invalid-sort";
  readonly requested: string;
  readonly message: string;
}

export interface QueryBuildInvalidInput {
  readonly kind: "invalid-input";
  readonly field: string;
  readonly message: string;
}

export type QueryBuildResult =
  | QueryBuildSuccess
  | QueryBuildInvalidCategory
  | QueryBuildInvalidSort
  | QueryBuildInvalidInput;

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Normalise a user-supplied keyword:
 *   * Trim leading/trailing whitespace.
 *   * Collapse internal whitespace runs to single spaces.
 *   * Truncate to MAX_QUERY_LENGTH (do NOT reject — the user typed something).
 *   * Return empty string for empty/whitespace input.
 */
function normalizeQuery(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const collapsed = raw.replace(/\s+/g, " ").trim();
  return collapsed.length > MAX_QUERY_LENGTH
    ? collapsed.slice(0, MAX_QUERY_LENGTH)
    : collapsed;
}

/**
 * Clamp a requested limit into the [1, MAX_LIMIT] range, falling back to
 * DEFAULT_LIMIT when the input is missing or non-numeric.
 */
function normalizeLimit(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return DEFAULT_LIMIT;
  const n = Math.floor(raw);
  if (n < 1) return DEFAULT_LIMIT;
  if (n > MAX_LIMIT) return MAX_LIMIT;
  return n;
}

/**
 * Derive the sort direction from the sort key.
 * Every direction choice is documented inline so future changes stay honest.
 */
function directionForSort(sort: DiscoverySortOption): "asc" | "desc" {
  switch (sort) {
    case "newest":
      return "desc";          // newest = created_at DESC
    case "oldest":
      return "asc";           // oldest = created_at ASC
    case "price-desc":
      return "desc";
    case "price-asc":
      return "asc";
    case "duration-asc":
      return "asc";
    case "alphabetical":
      return "asc";
    case "relevance":
      return "asc";           // relevance scores are higher-is-better; execution layer handles
    case "popularity":
      return "desc";          // most popular first
    default:
      return "asc";
  }
}

/**
 * Enforce the invariant that radius requires latitude + longitude.
 * filter-validation already does this, but callers might construct location
 * manually. Belt and suspenders.
 */
function isValidLocation(
  loc: QueryLocation
): { ok: true; value: QueryLocation } | { ok: false; message: string } {
  if (loc.radiusKm !== undefined) {
    if (loc.latitude === undefined || loc.longitude === undefined) {
      return {
        ok: false,
        message: "Location radius requires both latitude and longitude.",
      };
    }
  }
  if (loc.latitude !== undefined && (loc.latitude < -90 || loc.latitude > 90)) {
    return { ok: false, message: "Latitude must be between -90 and 90." };
  }
  if (loc.longitude !== undefined && (loc.longitude < -180 || loc.longitude > 180)) {
    return { ok: false, message: "Longitude must be between -180 and 180." };
  }
  return { ok: true, value: loc };
}

/**
 * Deep-freeze a query envelope so callers cannot mutate it.
 * Freezes only the top level + one level down — sufficient because all
 * nested values are primitives, arrays of primitives, or plain objects
 * already constructed by this file.
 */
function freezeQuery(q: DiscoveryQuery): DiscoveryQuery {
  Object.freeze(q.filters);
  Object.freeze(q.location);
  Object.freeze(q.sort);
  Object.freeze(q.pagination);
  Object.freeze(q.droppedFilters);
  return Object.freeze(q);
}

// =============================================================================
// MAIN BUILDER — FROM VALIDATED FILTERS
// =============================================================================

/**
 * Build a discovery query from an ALREADY-VALIDATED filter result.
 *
 * This is the primary entry point. It expects the output of
 * `validateFilters()` from filter-validation.ts — not raw client input.
 *
 * If you have raw client input (e.g., from URL params), run it through
 * `validateFilters()` first.
 *
 * @param validation  The result of `validateFilters()`.
 * @param options     Sort + pagination preferences. Optional; defaults applied.
 */
export function buildQueryFromValidation(
  validation: FilterValidationOutcome,
  options: {
    readonly sort?: DiscoverySortOption;
    readonly pagination?: Partial<PaginationRequest>;
  } = {}
): QueryBuildResult {
  // --- Category guard ---
  if (!validation.ok && validation.code === "unknown-category") {
    return {
      kind: "invalid-category",
      requested: validation.requested,
      message: validation.message,
    };
  }

  // --- Success path ---
  const validated = validation as FilterValidationResult;
  const { category, values } = validated;

  // --- Sort validation ---
  const requestedSort = options.sort ?? "relevance";
  const validSorts = VALID_SORTS_BY_CATEGORY[category];
  if (!validSorts.includes(requestedSort)) {
    return {
      kind: "invalid-sort",
      requested: requestedSort,
      message: `Sort "${requestedSort}" is not supported for category "${category}".`,
    };
  }

  // --- Keyword ---
  const rawQuery = (values.query as unknown) ?? "";
  const normalizedQuery = normalizeQuery(rawQuery);
  const searchableFields = SEARCHABLE_FIELDS_BY_CATEGORY[category];
  const keywordSupported = searchableFields.length > 0;

  // --- Location ---
  let location: QueryLocation | null = null;
  if (values.location !== undefined && values.location !== null) {
    const candidate = values.location as QueryLocation;
    const check = isValidLocation(candidate);
    if (!check.ok) {
      return {
        kind: "invalid-input",
        field: "location",
        message: check.message,
      };
    }
    location = check.value;
  }

  // --- createdAfter ---
  // filter-validation returns this as a string OR as { from?, to? }.
  // types.ts declares CommonDiscoveryFilters.createdAfter as a single ISO
  // string — so we only accept the string form here.
  let createdAfter: string | null = null;
  if (typeof values.createdAfter === "string") {
    createdAfter = values.createdAfter;
  }

  // --- Category-scoped filters ---
  // Strip out the "common" keys that we've already hoisted onto the query
  // envelope. Everything else is category-specific.
  const categorySpecificRaw: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (key === "query" || key === "location" || key === "createdAfter") {
      continue;
    }
    categorySpecificRaw[key] = value;
  }

  // Drop filters that aren't supported by this category. filter-validation
  // already prevents unknown fields from reaching `values`, but this extra
  // pass guards against manually-constructed validation results.
  const scopedFilters = stripUnsupportedFilters(category, categorySpecificRaw);

  // --- Pagination ---
  const pagination: QueryPagination = {
    cursor: options.pagination?.cursor ?? null,
    limit: normalizeLimit(options.pagination?.limit),
  };

  // --- Sort direction ---
  const sort: QuerySort = {
    field: requestedSort,
    direction: directionForSort(requestedSort),
  };

  // --- Dropped filters (observability) ---
  const droppedFilters = validated.unknownFields.slice();

  // --- Assemble + freeze ---
  const query: DiscoveryQuery = {
    category,
    query: normalizedQuery,
    keywordSupported,
    filters: scopedFilters,
    location,
    createdAfter,
    sort,
    pagination,
    droppedFilters,
  };

  return { kind: "ok", query: freezeQuery(query) };
}

// =============================================================================
// CONVENIENCE: BUILD FROM RAW INPUT
// =============================================================================

/**
 * Build a discovery query directly from raw client input, running validation
 * first. This is a convenience wrapper — call it only when you don't already
 * have a validation result.
 *
 * IMPORTANT: This function STILL does not trust the input. It runs it through
 * `validateFilters()`, which is the only place raw input becomes trusted.
 *
 * @param category  Raw category string (e.g., from URL params).
 * @param rawFilters Raw filter object (e.g., from URL params).
 * @param options   Sort + pagination preferences.
 */
export function buildQuery(
  category: string,
  rawFilters: unknown,
  options: {
    readonly sort?: DiscoverySortOption;
    readonly pagination?: Partial<PaginationRequest>;
  } = {}
): QueryBuildResult {
  // Lazy import to avoid pulling filter-validation into code paths that
  // don't need it. `require` isn't available in ESM; use a top-level import.
  // (Already imported at the top — left as a note for future refactors.)
  const validation = requireValidateFilters(category, rawFilters);
  return buildQueryFromValidation(validation, options);
}

// =============================================================================
// INTERNAL: avoid circular dependency concerns
// =============================================================================
// We reference validateFilters via a small indirection so tests can stub it
// if needed, and so this file doesn't hard-couple to the validateFilters
// implementation's exact export path.

import { validateFilters } from "./filter-validation";

function requireValidateFilters(
  category: string,
  raw: unknown
): FilterValidationOutcome {
  return validateFilters(category, raw);
}

// =============================================================================
// INTROSPECTION HELPERS
// =============================================================================

/**
 * Returns the filter keys that the given category supports.
 * Useful for UI code that wants to render only relevant filter controls.
 */
export function getSupportedFilterKeys(
  category: DiscoveryCategory
): readonly string[] {
  return DISCOVERY_FILTERS_BY_CATEGORY[category].map((d) => d.key);
}

/**
 * True if keyword search is supported for the category. Until
 * SEARCHABLE_FIELDS_BY_CATEGORY is populated, this always returns false —
 * callers should surface this honestly in the UI (e.g., disable the search
 * box for categories with no searchable fields).
 */
export function isKeywordSearchSupported(
  category: DiscoveryCategory
): boolean {
  return SEARCHABLE_FIELDS_BY_CATEGORY[category].length > 0;
}

/**
 * Returns a summary of what the query will search — useful for analytics
 * or user-facing "searching X, Y, Z" hints. Does NOT expose any internal
 * structure beyond the logical field names.
 */
export function describeQuery(query: DiscoveryQuery): {
  category: DiscoveryCategory;
  keyword: string;
  hasLocation: boolean;
  hasFilters: boolean;
  filterCount: number;
} {
  return {
    category: query.category,
    keyword: query.query,
    hasLocation: query.location !== null,
    hasFilters: Object.keys(query.filters).length > 0,
    filterCount: Object.keys(query.filters).length,
  };
}