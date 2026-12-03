// =============================================================================
// BUILDCORE SOLUTIONS — Universal Discovery Service
//
// The central application service coordinating BuildCore's Universal
// Discovery workflow. This is the ONE entry point that callers
// (server actions, API routes, page loaders) should use.
//
// The service orchestrates the existing layers in this exact order:
//   1. Category validation       (is this a real category?)
//   2. Filter validation         (are the filter values valid?)
//   3. Query construction        (build a DiscoveryQuery)
//   4. Repository execution      (fetch records)
//   5. Result processing         (wrap in a service-level result)
//
// It does NOT re-implement any of those steps. It calls into:
//   * filter-validation.ts → validateFilters()
//   * query-builder.ts     → buildQueryFromValidation()
//   * repository.ts        → executeQuery()
//
// CURRENT OPERATIONAL STATUS:
//   Public professional discovery uses the safe Supabase view in migration
//   0005. Other categories return explicit service errors until their schemas
//   and public access paths are implemented.
//
//   This is the honest outcome required by STEP 3. Real searching is not
//   operational yet, and the service reports that truth rather than
//   fabricating results.
//
// Design principles:
//   1. Orchestrate, don't duplicate: every step is a call into an existing
//      module. No validation logic in this file.
//   2. Category-aware: category is validated before any work is done.
//   3. Honest errors: the stub is surfaced as DiscoveryServiceUnavailable
//      (distinct from a query failure) so UIs can render honest "Coming
//      soon" states.
//   4. Server-authoritative: public professional reads use a view that
//      enforces visibility and professional-role conditions in the database.
//      No client-supplied identity or roles are used.
//   5. No secrets: internal errors are logged (if a logger is provided)
//      but never serialised to the user-facing result.
//
// Relationship to other files:
//   * types.ts             — DiscoveryCategory, DiscoveryResult
//   * filter-validation.ts — validateFilters()
//   * query-builder.ts     — buildQueryFromValidation(), DiscoveryQuery
//   * data-access-types.ts — DiscoveryExecutionContext, DiscoveryActor
//   * repository.ts        — getDiscoveryRepository(), executeQuery(),
//                            isDiscoveryUnimplemented()
//   * This file            — orchestrates all of the above
// =============================================================================

import type { DiscoveryCategory, DiscoveryResult } from "./types";
import type {
  DiscoveryExecutionContext,
  DiscoveryDataResult,
} from "./data-access-types";
import type { DiscoveryQuery } from "./query-builder";
import type { ValidationIssue } from "./filter-validation";
import { validateFilters } from "./filter-validation";
import { buildQueryFromValidation } from "./query-builder";
import {
  executeQuery,
  getDiscoveryRepository,
  isDiscoveryUnimplemented,
} from "./repository";
import { isDiscoveryCategory } from "./types";

// =============================================================================
// INPUT
// =============================================================================

/**
 * A structured discovery request. This is what the service accepts.
 *
 * Typically constructed by an upstream layer that parses URL params or a
 * JSON API body. The service NEVER accepts URL strings or raw HTTP requests
 * directly — those concerns belong to the caller.
 */
export interface DiscoveryRequest {
  /**
   * The category to search. Typed as `string` (not `DiscoveryCategory`) so
   * the service can validate it and return a clear error for unknown values.
   * The service narrows it to `DiscoveryCategory` before proceeding.
   */
  readonly category: string;
  /**
   * Raw filter input. UNTRUSTED — the service runs it through
   * validateFilters() before use. Any fields not present in the category's
   * filter definitions are dropped (and reported in `droppedFilters`).
   */
  readonly filters: unknown;
  /** Optional sort preference. Defaults to `"relevance"` when omitted. */
  readonly sort?: string;
  /** Optional pagination. Defaults applied by query-builder. */
  readonly pagination?: {
    readonly cursor?: string | null;
    readonly limit?: number;
  };
}

// =============================================================================
// OUTPUT
// =============================================================================

/**
 * A successful (or empty) discovery result. `result.kind` distinguishes
 * success from empty so callers can render the correct UI.
 */
export interface DiscoveryServiceSuccess {
  readonly ok: true;
  readonly kind: "success";
  /** The category that was searched (echoed for convenience). */
  readonly category: DiscoveryCategory;
  /** The underlying repository result (matches types.ts's DiscoveryResult). */
  readonly result: DiscoveryResult;
  /** The query that was executed (useful for logging / analytics). */
  readonly query: DiscoveryQuery;
  /** Non-fatal warnings from validation or repository. */
  readonly warnings: readonly ValidationIssue[];
}

/**
 * A generic service error. Includes validation failures, unsupported
 * categories, and repository failures.
 */
export interface DiscoveryServiceError {
  readonly ok: false;
  readonly kind: "error";
  /**
   * The error code. Matches the underlying source when possible:
   *   * "invalid-category"      — category not in DISCOVERY_CATEGORIES
   *   * "invalid-input"         — validation failed before query build
   *   * "invalid-query"         — query-builder rejected the input
   *   * "permission-denied"     — repository returned permission error
   *   * "service-error"         — repository returned any other error
   */
  readonly code:
    | "invalid-category"
    | "invalid-input"
    | "invalid-query"
    | "permission-denied"
    | "service-error";
  /** User-safe message. */
  readonly message: string;
  /** Whether retrying without user intervention might succeed. */
  readonly retryable: boolean;
  /** Validation issues when applicable (empty when the error isn't validation). */
  readonly issues: readonly ValidationIssue[];
  /** Internal detail for logs. NEVER serialised to a client. */
  readonly internal?: unknown;
}

/**
 * Discovery is not yet wired up. Distinct from DiscoveryServiceError because
 * the UI should render a "Coming soon" state, not a "your search failed"
 * state.
 */
export interface DiscoveryServiceUnavailable {
  readonly ok: false;
  readonly kind: "unavailable";
  readonly category: DiscoveryCategory;
  readonly message: string;
}

/**
 * The service's complete output. Discriminated on `ok`:
 *   * ok: true   → DiscoveryServiceSuccess
 *   * ok: false  → DiscoveryServiceError | DiscoveryServiceUnavailable
 */
export type DiscoveryServiceResult =
  | DiscoveryServiceSuccess
  | DiscoveryServiceError
  | DiscoveryServiceUnavailable;

// =============================================================================
// OPTIONAL LOGGER
// =============================================================================

/**
 * A minimal logger interface. The service does not import any logging
 * library — callers inject a logger that matches this shape. Keeps the
 * service testable and dependency-free.
 */
export interface DiscoveryLogger {
  error(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
}

// =============================================================================
// THE SERVICE
// =============================================================================

/**
 * Execute a discovery request. This is the single entry point.
 *
 * @param request  Structured discovery input. Category validated internally.
 * @param context  Trusted server-side execution context. NEVER from client.
 * @param logger   Optional logger for internal errors. Never shown to users.
 *
 * @returns DiscoveryServiceResult — always. Never throws.
 */
export async function discover(
  request: DiscoveryRequest,
  context: DiscoveryExecutionContext,
  logger?: DiscoveryLogger
): Promise<DiscoveryServiceResult> {
  // ---------------------------------------------------------------------------
  // Step 1: category validation
  // ---------------------------------------------------------------------------
  if (!isDiscoveryCategory(request.category)) {
    return {
      ok: false,
      kind: "error",
      code: "invalid-category",
      message: `"${request.category}" is not a valid discovery category.`,
      retryable: false,
      issues: [],
    };
  }

  const category = request.category;

  // ---------------------------------------------------------------------------
  // Step 2: short-circuit if repository is unimplemented
  // ---------------------------------------------------------------------------
  // This produces an HONEST "coming soon" signal rather than triggering
  // validation on data that will never be searched. Also avoids logging
  // spurious "false failures."
  if (isDiscoveryUnimplemented()) {
    return {
      ok: false,
      kind: "unavailable",
      category,
      message: `Discovery for ${category} is not yet available. Please check back soon.`,
    };
  }

  // ---------------------------------------------------------------------------
  // Step 3: filter validation
  // ---------------------------------------------------------------------------
  const validation = validateFilters(category, request.filters);

  if (!validation.ok) {
    // Fatal validation error — the category itself was rejected. This can't
    // happen here because we already validated the category above, but the
    // union requires exhaustive handling.
    return {
      ok: false,
      kind: "error",
      code: "invalid-category",
      message: validation.message,
      retryable: false,
      issues: [],
      internal: { requested: validation.requested },
    };
  }

  // ---------------------------------------------------------------------------
  // Step 4: build the query
  // ---------------------------------------------------------------------------
  const sort =
    typeof request.sort === "string" && request.sort.length > 0
      ? (request.sort as Parameters<typeof buildQueryFromValidation>[1] extends
          | { sort?: infer S }
          | undefined
          ? S
          : never)
      : undefined;

  const buildResult = buildQueryFromValidation(validation, {
    sort,
    pagination: request.pagination,
  });

  if (buildResult.kind === "invalid-category") {
    return {
      ok: false,
      kind: "error",
      code: "invalid-category",
      message: buildResult.message,
      retryable: false,
      issues: [],
      internal: { requested: buildResult.requested },
    };
  }

  if (buildResult.kind === "invalid-sort") {
    return {
      ok: false,
      kind: "error",
      code: "invalid-input",
      message: buildResult.message,
      retryable: false,
      issues: [],
      internal: { field: "sort", requested: buildResult.requested },
    };
  }

  if (buildResult.kind === "invalid-input") {
    return {
      ok: false,
      kind: "error",
      code: "invalid-input",
      message: buildResult.message,
      retryable: false,
      issues: [],
      internal: { field: buildResult.field },
    };
  }

  const query = buildResult.query;

  // ---------------------------------------------------------------------------
  // Step 5: execute against the repository
  // ---------------------------------------------------------------------------
  let dataResult;
  try {
    dataResult = await executeQuery(query, context);
  } catch (err) {
    // Repository should NEVER throw per its contract, but defensive coding:
    // if it does, don't leak the exception to the caller.
    logger?.error("Discovery repository threw unexpectedly", {
      category,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      kind: "error",
      code: "service-error",
      message: "Discovery is temporarily unavailable. Please try again.",
      retryable: true,
      issues: [],
      internal: err,
    };
  }

  // ---------------------------------------------------------------------------
  // Step 6: process the repository result
  // ---------------------------------------------------------------------------
  if (dataResult.data.kind === "error") {
    // Map the types.ts error code to the service-level code.
    const { code, message } = dataResult.data;

    // DiscoveryError from types.ts uses:
    //   "invalid-query" | "unauthorized" | "rate-limited" | "service-error"
    const serviceCode:
      | "invalid-query"
      | "permission-denied"
      | "service-error" =
      code === "invalid-query"
        ? "invalid-query"
        : code === "unauthorized"
        ? "permission-denied"
        : "service-error";

    logger?.error("Discovery repository returned error", {
      category,
      code,
      message,
    });

    return {
      ok: false,
      kind: "error",
      code: serviceCode,
      message,
      retryable: code === "rate-limited" || code === "service-error",
      issues: validation.issues,
      internal: { repositoryCode: code },
    };
  }

  // Success or empty — both are valid outcomes.
  // Map repository warnings (from data-access-types) into validation issues
  // shape so the caller has one consistent warning array.
  const mappedWarnings: ValidationIssue[] = (dataResult.warnings ?? []).map(
    (w) => ({
      code:
        w.code === "sort-fallback"
          ? "invalid-option"
          : w.code === "keyword-unsupported"
          ? "unknown-field"
          : w.code === "filter-dropped"
          ? "unknown-field"
          : "empty-value",
      field: w.field ?? "unknown",
      message: w.message,
    })
  );

  return {
    ok: true,
    kind: "success",
    category,
    result: dataResult.data,
    query,
    warnings: [...validation.issues, ...mappedWarnings],
  };
}

export async function discoverProfessionalById(
  id: string,
  context: DiscoveryExecutionContext
): Promise<DiscoveryDataResult> {
  return getDiscoveryRepository().professionalById(id, context);
}

// =============================================================================
// CONVENIENCE HELPERS
// =============================================================================

/**
 * True when the current repository is the stub (discovery not wired up).
 * Delegates to repository.ts — do not duplicate the check.
 */
export function isDiscoveryAvailable(): boolean {
  return !isDiscoveryUnimplemented();
}

/**
 * Describe what discovery is currently capable of. Useful for admin
 * dashboards or status endpoints.
 */
export function describeDiscoveryCapability(): {
  readonly available: boolean;
  readonly reason?: string;
} {
  if (!isDiscoveryUnimplemented()) {
    return { available: true };
  }
  return {
    available: false,
    reason: "No discovery repository has been configured.",
  };
}