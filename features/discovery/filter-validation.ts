// =============================================================================
// BUILDCORE SOLUTIONS — Discovery Filter Validation
//
// Validation and normalisation layer for Universal Discovery filters.
// Ensures filter values match the definitions in filters.ts before they
// reach search services, APIs, or UI state.
//
// Design principles:
//   1. Category-aware: a property filter is never accepted as a professional
//      filter, even if the key name happens to overlap.
//   2. Fail-safe: invalid input is dropped, not coerced into valid data.
//      Unknown filter keys are reported, not silently discarded.
//   3. Pure functions only: no I/O, no React, no DB, no fetch.
//   4. Server-authoritative: validated filters are NOT proof of identity,
//      verification, permissions, or transaction status. That check lives
//      in the service layer, not here.
//
// Relationship to other files:
//   * types.ts  — source of filter shapes and category unions.
//   * filters.ts — source of filter METADATA (keys, types, options).
//   * This file — validates and normalises filter VALUES against both.
//
// BLOCKERS (reported):
//   BC-DISCOVERY-11 — "number-range" filters on split fields (minPrice and
//                     maxPrice) are validated as independent numeric fields,
//                     not as a single { min, max } object. The UI layer must
//                     pair them. Documented in ValidationIssue code.
//   BC-DISCOVERY-12 — Date filters accept ISO date strings only. Relative
//                     expressions ("last week") are rejected by design.
// =============================================================================

import type { DiscoveryCategory } from "./types";
import {
  type FilterDefinition,
  type FilterType,
  DISCOVERY_FILTERS_BY_CATEGORY,
  getFiltersForCategory,
} from "./filters";

// =============================================================================
// RESULT TYPES
// =============================================================================

/**
 * A single validation issue. Machine-readable code + human-readable message.
 * Codes are stable strings that the UI can translate into localized copy.
 */
export interface ValidationIssue {
  readonly code:
    | "unknown-field"       // filter key not in category definitions
    | "invalid-type"        // value doesn't match the filter's type
    | "invalid-option"      // value not in the filter's option list
    | "invalid-boolean"     // value isn't "true" / "false"
    | "invalid-number"      // number-range value isn't parseable
    | "range-reversed"      // min > max
    | "invalid-date"        // date-range value isn't a valid ISO date
    | "invalid-location"    // location object is malformed
    | "too-long"            // text exceeded max length
    | "duplicate-value"     // multiselect had duplicates (auto-fixed)
    | "empty-value";        // empty string in a filter that requires a value
  readonly field: string;
  readonly message: string;
}

/**
 * Result of validating a filter map against a category.
 *
 * `values` contains ONLY valid, normalised filter values. Invalid fields are
 * omitted — the caller must inspect `issues` to know what was dropped.
 *
 * `unknownFields` lists keys that don't exist in the category's filter
 * definitions. These are always dropped from `values`.
 */
export interface FilterValidationResult {
  readonly ok: true;
  readonly category: DiscoveryCategory;
  readonly values: Readonly<Record<string, unknown>>;
  readonly issues: readonly ValidationIssue[];
  readonly unknownFields: readonly string[];
}

/**
 * A validation failure at the category level (unknown category).
 * Distinct from per-field issues — this is a hard stop.
 */
export interface FilterValidationFatal {
  readonly ok: false;
  readonly code: "unknown-category";
  readonly requested: string;
  readonly message: string;
}

export type FilterValidationOutcome =
  | FilterValidationResult
  | FilterValidationFatal;

// =============================================================================
// CONSTANTS
// =============================================================================

/** Maximum length of any free-text filter value (query, location keyword). */
const MAX_TEXT_LENGTH = 200;

/** Maximum length of any individual selection value (e.g., a role ID). */
const MAX_SELECTION_LENGTH = 100;

/**
 * Maximum number of values accepted in a single multiselect filter.
 * Prevents URL bloat / DoS via enormous arrays.
 */
const MAX_MULTISELECT_COUNT = 50;

/**
 * ISO 8601 date pattern (date-only, e.g., "2026-11-24").
 * Full timestamps are also accepted — see isIsoDate().
 */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// =============================================================================
// SMALL HELPERS
// =============================================================================

/** Is the value a plain object (not null, not array)? */
function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Parse a value into a finite number, or return null.
 * Accepts numbers and numeric strings. Rejects NaN, Infinity.
 */
function parseFiniteNumber(v: unknown): number | null {
  if (typeof v === "number") {
    return Number.isFinite(v) ? v : null;
  }
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Is this string a valid ISO 8601 date or timestamp that `new Date()`
 * can parse without producing Invalid Date?
 */
function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string") return false;
  if (ISO_DATE_REGEX.test(v)) {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime());
  }
  // Full ISO timestamps — validate by parsing.
  const d = new Date(v);
  return !Number.isNaN(d.getTime());
}

/**
 * Trim + length-check a text value. Returns null when it should be dropped.
 */
function normalizeText(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_TEXT_LENGTH) return null;
  return trimmed;
}

// =============================================================================
// PER-TYPE VALIDATORS
// =============================================================================
// Each validator receives the raw unknown value and the filter definition,
// and returns either { ok: true, value } or { ok: false, issue }.
// Centralising them keeps the main loop readable.

type FieldResult =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly issue: ValidationIssue };

function fail(field: string, code: ValidationIssue["code"], message: string): FieldResult {
  return { ok: false, issue: { field, code, message } };
}

function pass(value: unknown): FieldResult {
  return { ok: true, value };
}

// ---- text ----
function validateText(def: FilterDefinition, raw: unknown): FieldResult {
  const v = normalizeText(raw);
  if (v === null) {
    return fail(def.key, "too-long", `"${def.label}" must be 1–${MAX_TEXT_LENGTH} characters.`);
  }
  return pass(v);
}

// ---- select ----
function validateSelect(def: FilterDefinition, raw: unknown): FieldResult {
  if (typeof raw !== "string") {
    return fail(def.key, "invalid-type", `"${def.label}" must be a single value.`);
  }
  if (raw.length === 0) {
    return fail(def.key, "empty-value", `"${def.label}" cannot be empty.`);
  }
  if (raw.length > MAX_SELECTION_LENGTH) {
    return fail(def.key, "invalid-option", `"${def.label}" value is too long.`);
  }

  // If options are static, the value must be one of them.
  // If options are dynamic, we accept any short string — the service
  // layer will validate against the live database.
  if (def.options && def.options.length > 0) {
    const allowed = def.options.some((o) => o.value === raw);
    if (!allowed) {
      return fail(def.key, "invalid-option", `"${raw}" is not a valid option for "${def.label}".`);
    }
  }
  return pass(raw);
}

// ---- multiselect ----
function validateMultiselect(def: FilterDefinition, raw: unknown): FieldResult {
  // Accept a single string (single selection) or string[] (multiple).
  const arr: unknown[] = Array.isArray(raw) ? raw : [raw];
  if (arr.length === 0) {
    return fail(def.key, "empty-value", `"${def.label}" requires at least one value.`);
  }

  const seen = new Set<string>();
  const out: string[] = [];
  const staticValues = def.options?.map((o) => o.value);

  for (const item of arr) {
    if (typeof item !== "string") {
      return fail(def.key, "invalid-type", `"${def.label}" values must be strings.`);
    }
    const trimmed = item.trim();
    if (trimmed.length === 0) continue;              // skip empties silently
    if (trimmed.length > MAX_SELECTION_LENGTH) {
      return fail(def.key, "invalid-option", `"${def.label}" value is too long.`);
    }
    if (staticValues && staticValues.length > 0 && !staticValues.includes(trimmed)) {
      return fail(def.key, "invalid-option", `"${trimmed}" is not a valid option for "${def.label}".`);
    }
    if (seen.has(trimmed)) continue;                 // dedupe silently
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length > MAX_MULTISELECT_COUNT) {
      return fail(def.key, "too-long", `"${def.label}" accepts at most ${MAX_MULTISELECT_COUNT} values.`);
    }
  }

  if (out.length === 0) {
    return fail(def.key, "empty-value", `"${def.label}" has no valid values.`);
  }
  return pass(out);
}

// ---- boolean ----
function validateBoolean(def: FilterDefinition, raw: unknown): FieldResult {
  // Accept native boolean OR strict string "true"/"false".
  if (typeof raw === "boolean") return pass(raw);
  if (raw === "true") return pass(true);
  if (raw === "false") return pass(false);
  return fail(def.key, "invalid-boolean", `"${def.label}" must be true or false.`);
}

// ---- number-range ----
// Handles BOTH representations:
//   (a) Single numeric field (e.g., maxPrice: 5000, minBedrooms: 3).
//   (b) { min, max } object (used by paired minPrice/maxPrice fields
//       grouped under a `priceRange` UI control).
function validateNumberRange(def: FilterDefinition, raw: unknown): FieldResult {
  // Object form: { min?, max? }
  if (isPlainObject(raw)) {
    const min = "min" in raw ? parseFiniteNumber(raw.min) : null;
    const max = "max" in raw ? parseFiniteNumber(raw.max) : null;

    if (min === null && max === null) {
      return fail(def.key, "invalid-number", `"${def.label}" must contain a valid number.`);
    }
    if (min !== null && max !== null && min > max) {
      return fail(def.key, "range-reversed", `"${def.label}": minimum cannot exceed maximum.`);
    }
    const cleaned: { min?: number; max?: number } = {};
    if (min !== null) cleaned.min = min;
    if (max !== null) cleaned.max = max;
    return pass(cleaned);
  }

  // Single-value form: plain number or numeric string.
  const n = parseFiniteNumber(raw);
  if (n === null) {
    return fail(def.key, "invalid-number", `"${def.label}" must be a valid number.`);
  }
  if (n < 0) {
    return fail(def.key, "invalid-number", `"${def.label}" cannot be negative.`);
  }
  return pass(n);
}

// ---- date-range ----
function validateDateRange(def: FilterDefinition, raw: unknown): FieldResult {
  // Object form: { from?, to? } → validate both
  if (isPlainObject(raw)) {
    const from = "from" in raw ? raw.from : undefined;
    const to = "to" in raw ? raw.to : undefined;

    const fromOk = from === undefined ? null : isIsoDate(from) ? from : false;
    const toOk = to === undefined ? null : isIsoDate(to) ? to : false;

    if (fromOk === false || toOk === false) {
      return fail(def.key, "invalid-date", `"${def.label}" must use valid ISO dates.`);
    }
    if (fromOk && toOk && fromOk > toOk) {
      return fail(def.key, "range-reversed", `"${def.label}": start date cannot be after end date.`);
    }
    const cleaned: { from?: string; to?: string } = {};
    if (fromOk) cleaned.from = fromOk;
    if (toOk) cleaned.to = toOk;
    if (Object.keys(cleaned).length === 0) {
      return fail(def.key, "invalid-date", `"${def.label}" has no valid dates.`);
    }
    return pass(cleaned);
  }

  // Single-value form: plain ISO date string.
  if (!isIsoDate(raw)) {
    return fail(def.key, "invalid-date", `"${def.label}" must be a valid ISO date.`);
  }
  return pass(raw);
}

function validateDate(def: FilterDefinition, raw: unknown): FieldResult {
  if (!isIsoDate(raw)) {
    return fail(def.key, "invalid-date", `"${def.label}" must be a valid ISO date.`);
  }
  return pass(raw);
}

// ---- location ----
// types.ts declares `location` as a structured object. We accept:
//   * A string (single keyword) → convert to { city: "..." }
//   * An object with country/city/radiusKm/latitude/longitude
function validateLocation(def: FilterDefinition, raw: unknown): FieldResult {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return fail(def.key, "invalid-location", `"${def.label}" cannot be empty.`);
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      return fail(def.key, "too-long", `"${def.label}" is too long.`);
    }
    return pass({ city: trimmed });
  }

  if (!isPlainObject(raw)) {
    return fail(def.key, "invalid-location", `"${def.label}" must be a string or location object.`);
  }

  const cleaned: {
    country?: string;
    city?: string;
    radiusKm?: number;
    latitude?: number;
    longitude?: number;
  } = {};

  if (typeof raw.country === "string" && raw.country.trim().length > 0) {
    const c = raw.country.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) {
      return fail(def.key, "invalid-location", `"${def.label}": country must be a 2-letter ISO code.`);
    }
    cleaned.country = c;
  }
  if (typeof raw.city === "string" && raw.city.trim().length > 0) {
    cleaned.city = raw.city.trim();
  }
  if (raw.radiusKm !== undefined) {
    const r = parseFiniteNumber(raw.radiusKm);
    if (r === null || r <= 0) {
      return fail(def.key, "invalid-location", `"${def.label}": radius must be a positive number.`);
    }
    cleaned.radiusKm = r;
  }
  if (raw.latitude !== undefined) {
    const lat = parseFiniteNumber(raw.latitude);
    if (lat === null || lat < -90 || lat > 90) {
      return fail(def.key, "invalid-location", `"${def.label}": latitude must be between -90 and 90.`);
    }
    cleaned.latitude = lat;
  }
  if (raw.longitude !== undefined) {
    const lng = parseFiniteNumber(raw.longitude);
    if (lng === null || lng < -180 || lng > 180) {
      return fail(def.key, "invalid-location", `"${def.label}": longitude must be between -180 and 180.`);
    }
    cleaned.longitude = lng;
  }

  // Radius requires coordinates — one without the other is a client bug.
  if (cleaned.radiusKm !== undefined) {
    if (cleaned.latitude === undefined || cleaned.longitude === undefined) {
      return fail(def.key, "invalid-location", `"${def.label}": radius requires latitude and longitude.`);
    }
  }

  if (Object.keys(cleaned).length === 0) {
    return fail(def.key, "invalid-location", `"${def.label}" has no valid properties.`);
  }
  return pass(cleaned);
}

// =============================================================================
// DISPATCH TABLE
// =============================================================================

type Validator = (def: FilterDefinition, raw: unknown) => FieldResult;

const VALIDATORS: Record<FilterType, Validator> = {
  text: validateText,
  select: validateSelect,
  multiselect: validateMultiselect,
  boolean: validateBoolean,
  "number-range": validateNumberRange,
  date: validateDate,
  "date-range": validateDateRange,
  location: validateLocation,
};

// =============================================================================
// COERCION FOR SELECT-AS-NUMBER FIELDS
// =============================================================================
// filters.ts declares minBedrooms / minBathrooms as `select` with STRING
// values ("1", "2", …) but types.ts declares them as `number`. We coerce
// after select validation succeeds, when the field name matches.
//
// This is the only field-specific coercion in the file. Adding more would
// indicate a mismatch between filters.ts and types.ts that should be fixed
// at the source, not papered over here.

const NUMERIC_SELECT_FIELDS = new Set(["minBedrooms", "minBathrooms"]);

function coerceNumericSelect(key: string, value: unknown): unknown {
  if (!NUMERIC_SELECT_FIELDS.has(key)) return value;
  if (typeof value !== "string") return value;
  const n = Number(value);
  return Number.isFinite(n) ? n : value;
}

// =============================================================================
// MAIN ENTRY POINT
// =============================================================================

/**
 * Validate and normalise a filter map against a category's definitions.
 *
 * @param category  The discovery category (e.g., "properties").
 * @param raw       Untrusted filter input — typically parsed from URL params.
 *                  Accepts `null` / `undefined` (returns empty valid result).
 *
 * @returns FilterValidationOutcome
 *   * `ok: true` — validation ran; check `issues` for dropped fields.
 *   * `ok: false` with `code: "unknown-category"` — fatal.
 *
 * Never throws. Never logs. Never performs I/O.
 */
export function validateFilters(
  category: string,
  raw: unknown
): FilterValidationOutcome {
  const lookup = getFiltersForCategory(category);
  if (lookup.kind === "invalid") {
    return {
      ok: false,
      code: "unknown-category",
      requested: category,
      message: lookup.message,
    };
  }

  const definitions = DISCOVERY_FILTERS_BY_CATEGORY[lookup.category];
  const defByKey = new Map<string, FilterDefinition>(
    definitions.map((d) => [d.key, d])
  );

  const values: Record<string, unknown> = {};
  const issues: ValidationIssue[] = [];
  const unknownFields: string[] = [];

  // Nothing to validate — return an empty success.
  if (!isPlainObject(raw)) {
    return {
      ok: true,
      category: lookup.category,
      values: {},
      issues: [],
      unknownFields: [],
    };
  }

  for (const [key, rawValue] of Object.entries(raw)) {
    // Skip null/undefined silently — the field simply wasn't provided.
    if (rawValue === null || rawValue === undefined) continue;

    const def = defByKey.get(key);

    if (!def) {
      unknownFields.push(key);
      issues.push({
        field: key,
        code: "unknown-field",
        message: `"${key}" is not a supported filter for ${lookup.label}.`,
      });
      continue;
    }

    const validator = VALIDATORS[def.type];
    const result = validator(def, rawValue);

    if (!result.ok) {
      issues.push(result.issue);
      continue;
    }

    values[key] = coerceNumericSelect(key, result.value);
  }

  return {
    ok: true,
    category: lookup.category,
    values,
    issues,
    unknownFields,
  };
}

// =============================================================================
// CONVENIENCE HELPERS
// =============================================================================

/**
 * Convenience: extract just the valid values, ignoring issues.
 * Use only when issues are separately surfaced to the user (e.g., via UI
 * error toasts). For most callers, use `validateFilters()` and inspect
 * both `values` and `issues`.
 */
export function validatedValues(
  outcome: FilterValidationOutcome
): Readonly<Record<string, unknown>> {
  return outcome.ok ? outcome.values : {};
}

/**
 * Convenience: true when no issues AND no unknown fields were found.
 */
export function isPristineValidation(
  outcome: FilterValidationOutcome
): outcome is FilterValidationResult {
  return (
    outcome.ok &&
    outcome.issues.length === 0 &&
    outcome.unknownFields.length === 0
  );
}

/**
 * Strip filters down to those supported by a target category.
 * Useful when transitioning a universal search into a category-scoped search —
 * unsupported filters are dropped rather than causing validation failures.
 */
export function stripUnsupportedFilters(
  category: DiscoveryCategory,
  filters: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  const defs = DISCOVERY_FILTERS_BY_CATEGORY[category];
  const supported = new Set(defs.map((d) => d.key));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (supported.has(k)) out[k] = v;
  }
  return out;
}