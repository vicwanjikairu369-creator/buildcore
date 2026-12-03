// =============================================================================
// BUILDCORE SOLUTIONS — Discovery Search Parameters
//
// Framework-independent parsing and serialization for discovery URL params.
// Zero React, zero Next.js, zero Supabase, zero external dependencies.
//
// Supported URL parameters:
//   q             — search query (string)
//   category      — one or more categories, comma-separated (e.g., "services,properties")
//   location      — free-form location keyword (mapped to DiscoveryLocation.city)
//   page          — 1-based page number (default 1)
//   limit         — results per page (default 20, max 50)
//   sort          — sort option (validated per category in service layer)
//   availability  — opaque availability filter (interpreted per category)
//
// Design:
//   * Parse returns a discriminated union — success or invalid — with
//     field-level error messages. Invalid values are not silently converted.
//   * Serialize omits defaults (page=1, limit=20) so URLs stay clean.
//   * Values are URL-encoded via URLSearchParams.set, which handles
//     all escaping.
//   * Existing unrelated query params are NOT preserved or included —
//     the caller is responsible for merging if needed.
//
// BLOCKERS (reported):
//   BC-DISCOVERY-06 — URL uses page-based pagination; internal model is
//                     cursor-based (File 152). Service layer must translate
//                     page → cursor at query time.
//   BC-DISCOVERY-07 — `location` param is a keyword; internally mapped to
//                     DiscoveryLocation.city only. Geocoding deferred.
//
// =============================================================================

import {
  type DiscoveryCategory,
  type DiscoveryLocation,
  type DiscoverySortOption,
  type PaginationRequest,
  DISCOVERY_SORT_OPTIONS,
  DISCOVERY_CATEGORY_LABELS,
  isDiscoveryCategory,
  normalizeCategories,
} from "./types";

// =============================================================================
// INPUT TYPE
// =============================================================================
// Framework-independent structural type. Both URLSearchParams and Next.js's
// ReadonlyURLSearchParams satisfy this. Do not import from next/navigation
// here — this file must remain usable outside Next.js.

export interface SearchParamsInput {
  get(key: string): string | null;
}

// =============================================================================
// CANONICAL SEARCH PARAMS SHAPE
// =============================================================================

/**
 * The canonical discovery search parameters after parsing and normalization.
 * This shape is stable across all 7 discovery categories.
 */
export interface DiscoverySearchParams {
  /** Free-text query. Null when absent or empty after trimming. */
  readonly query: string | null;

  /** Selected categories. Empty array means "all categories". */
  readonly categories: readonly DiscoveryCategory[];

  /** Structured location. Null when absent. */
  readonly location: DiscoveryLocation | null;

  /** Sort option. Validated against DISCOVERY_SORT_OPTIONS. */
  readonly sort: DiscoverySortOption;

  /**
   * Pagination. Internally cursor-based (File 152). The URL exposes page
   * and limit; the service layer translates.
   */
  readonly pagination: PaginationRequest;

  /**
   * Opaque availability filter. Interpretation is category-specific.
   * Null when absent.
   */
  readonly availability: string | null;
}

// =============================================================================
// CONSTANTS
// =============================================================================

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 50;

// =============================================================================
// RESULT TYPES
// =============================================================================

export interface ParseSuccess {
  readonly kind: "ok";
  readonly params: DiscoverySearchParams;
}

export interface ParseInvalid {
  readonly kind: "invalid";
  /** Field-level error messages, keyed by URL param name. */
  readonly fields: Readonly<Record<string, string>>;
  /** Best-effort parsed params — invalid fields fall back to defaults. */
  readonly params: DiscoverySearchParams;
}

export type ParseResult = ParseSuccess | ParseInvalid;

// =============================================================================
// PARSING
// =============================================================================

/**
 * Parses URL search parameters into canonical discovery params.
 *
 * Handles:
 *   * Missing/empty query values (null, not "").
 *   * Comma-separated category lists.
 *   * Numeric page/limit with bounds checking.
 *   * Sort option validation.
 *   * Whitespace trimming.
 *
 * Invalid inputs (e.g., non-numeric page, unknown sort) surface as
 * `kind: 'invalid'` with field-level messages — but the parsed `params`
 * object still contains best-effort values (defaults for the invalid field)
 * so the UI can degrade gracefully.
 */
export function parseDiscoverySearchParams(
  input: SearchParamsInput
): ParseResult {
  const fieldErrors: Record<string, string> = {};

  // ---- Query ----
  const rawQ = input.get("q");
  const query = rawQ && rawQ.trim().length > 0 ? rawQ.trim() : null;
  // No error for empty query — it just means "no keyword filter."

  // ---- Categories ----
  // Supports both "category=services" and "category=services,properties".
  // Invalid categories are dropped silently (matches normalizeCategories).
  // We do surface a soft warning if the caller explicitly passed something
  // that looks like a category but isn't recognized.
  const rawCategory = input.get("category");
  let categories: DiscoveryCategory[] = [];
  if (rawCategory) {
    const parts = rawCategory
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const valid: DiscoveryCategory[] = [];
    for (const part of parts) {
      if (isDiscoveryCategory(part)) {
        valid.push(part);
      } else {
        fieldErrors.category =
          `Unknown category "${part}". Valid options: ${DISCOVERY_CATEGORY_LABELS && Object.keys(DISCOVERY_CATEGORY_LABELS).join(", ")}`;
      }
    }
    categories = normalizeCategories(valid);
  }

  // ---- Location ----
  // Free-form keyword. Mapped to DiscoveryLocation.city only.
  const rawLocation = input.get("location");
  const locationValue = rawLocation && rawLocation.trim().length > 0
    ? rawLocation.trim()
    : null;
  const location: DiscoveryLocation | null = locationValue
    ? {
        country: "",
        city: locationValue,
        latitude: null,
        longitude: null,
      }
    : null;

  // ---- Page ----
  const rawPage = input.get("page");
  let page = DEFAULT_PAGE;
  if (rawPage !== null) {
    const parsedPage = Number(rawPage);
    if (
      !Number.isFinite(parsedPage) ||
      !Number.isInteger(parsedPage) ||
      parsedPage < 1
    ) {
      fieldErrors.page = "Page must be a positive integer.";
      page = DEFAULT_PAGE;
    } else {
      page = parsedPage;
    }
  }

  // ---- Limit ----
  const rawLimit = input.get("limit");
  let limit = DEFAULT_LIMIT;
  if (rawLimit !== null) {
    const parsedLimit = Number(rawLimit);
    if (
      !Number.isFinite(parsedLimit) ||
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1
    ) {
      fieldErrors.limit = "Limit must be a positive integer.";
      limit = DEFAULT_LIMIT;
    } else if (parsedLimit > MAX_LIMIT) {
      fieldErrors.limit = `Limit cannot exceed ${MAX_LIMIT}.`;
      limit = MAX_LIMIT;
    } else {
      limit = parsedLimit;
    }
  }

  // ---- Sort ----
  const rawSort = input.get("sort");
  let sort: DiscoverySortOption = "relevance";
  if (rawSort !== null) {
    if ((DISCOVERY_SORT_OPTIONS as readonly string[]).includes(rawSort)) {
      sort = rawSort as DiscoverySortOption;
    } else {
      fieldErrors.sort = `Unknown sort option "${rawSort}".`;
      sort = "relevance";
    }
  }

  // ---- Availability ----
  const rawAvailability = input.get("availability");
  const availability =
    rawAvailability && rawAvailability.trim().length > 0
      ? rawAvailability.trim()
      : null;

  // ---- Build canonical params ----
  const pagination: PaginationRequest = {
    cursor: null, // Service layer translates page → cursor
    limit,
  };

  const params: DiscoverySearchParams = {
    query,
    categories,
    location,
    sort,
    pagination,
    availability,
  };

  // ---- Return ----
  if (Object.keys(fieldErrors).length > 0) {
    return { kind: "invalid", fields: fieldErrors, params };
  }
  return { kind: "ok", params };
}

// =============================================================================
// SERIALIZATION
// =============================================================================

/**
 * Serializes canonical discovery params into URL search parameters.
 *
 * Omits:
 *   * null query (no `q=` param)
 *   * empty categories (no `category=` param)
 *   * null location (no `location=` param)
 *   * null availability (no `availability=` param)
 *   * default page (no `page=1` — keeps URLs clean)
 *   * default limit (no `limit=20`)
 *   * default sort (no `sort=relevance`)
 *
 * Includes everything else.
 *
 * This function does NOT preserve existing unrelated URL params. If the
 * caller needs to merge (e.g., preserve a `ref` param for tracking), they
 * should build a new URLSearchParams from the old one, delete the
 * discovery-related keys, then append from this function's output.
 */
export function serializeDiscoverySearchParams(
  params: DiscoverySearchParams,
  defaults: { page?: number; limit?: number; sort?: DiscoverySortOption } = {}
): URLSearchParams {
  const out = new URLSearchParams();

  // ---- Query ----
  if (params.query && params.query.trim().length > 0) {
    out.set("q", params.query.trim());
  }

  // ---- Categories ----
  if (params.categories.length > 0) {
    out.set("category", params.categories.join(","));
  }

  // ---- Location ----
  if (params.location && params.location.city) {
    out.set("location", params.location.city);
  }

  // ---- Page / Limit ----
  // NOTE: pagination.cursor is null in the current model; the caller
  // supplies page/limit separately. When page-based pagination is wired
  // to the backend, this method will accept a page from params. For now,
  // it accepts page/limit via `defaults` and falls back to DEFAULT_PAGE
  // / DEFAULT_LIMIT.
  const effectivePage = defaults.page ?? DEFAULT_PAGE;
  const effectiveLimit = params.pagination.limit;
  const defaultLimit = defaults.limit ?? DEFAULT_LIMIT;
  const defaultSort = defaults.sort ?? "relevance";

  if (effectivePage !== DEFAULT_PAGE) {
    out.set("page", String(effectivePage));
  }
  if (effectiveLimit !== defaultLimit) {
    out.set("limit", String(effectiveLimit));
  }

  // ---- Sort ----
  if (params.sort !== defaultSort) {
    out.set("sort", params.sort);
  }

  // ---- Availability ----
  if (params.availability) {
    out.set("availability", params.availability.trim());
  }

  return out;
}

// =============================================================================
// CONVENIENCE: ROUND-TRIP CHECK
// =============================================================================
// A helper that expresses the invariant "parse ∘ serialize ≡ identity" for
// well-formed inputs. Useful for testing.

/**
 * Returns true if serializing then re-parsing the given params produces
 * a semantically equivalent result. This is a pure predicate — useful for
 * asserting round-trip correctness in tests.
 *
 * Note: `page` and `cursor` are not fully round-tripped in the current
 * model (see BC-DISCOVERY-06). This helper compares the fields that ARE
 * round-tripped: query, categories, location, sort, availability.
 */
export function roundTrips(params: DiscoverySearchParams): boolean {
  const serialized = serializeDiscoverySearchParams(params);
  const reparsed = parseDiscoverySearchParams(serialized);

  if (reparsed.kind !== "ok") return false;

  const a = params;
  const b = reparsed.params;

  // Compare query (null vs null, or trimmed equality)
  const qa = a.query?.trim() ?? null;
  const qb = b.query?.trim() ?? null;
  if (qa !== qb) return false;

  // Compare categories (order-insensitive)
  const ca = [...a.categories].sort().join(",");
  const cb = [...b.categories].sort().join(",");
  if (ca !== cb) return false;

  // Compare location (city only, since that's all the URL carries)
  const la = a.location?.city ?? null;
  const lb = b.location?.city ?? null;
  if (la !== lb) return false;

  // Compare sort
  if (a.sort !== b.sort) return false;

  // Compare availability
  const aa = a.availability?.trim() ?? null;
  const ab = b.availability?.trim() ?? null;
  if (aa !== ab) return false;

  return true;
}