// =============================================================================
// BUILDCORE SOLUTIONS — Discovery Data-Access Contracts
//
// Typed contract between the discovery engine and its database execution
// layer. This file defines ONLY interfaces and types — no
// implementations, no queries, no Supabase, no I/O.
//
// The Supabase repository implements the public-professional access path
// against these contracts; other categories remain unsupported.
//
// Design principles:
//   1. Provider-agnostic: no import of any database library. Supabase,
//      Postgres, or any future backend must satisfy the same interface.
//   2. Security-first: caller-supplied identity is never accepted. Every
//      authenticated request carries an Actor constructed by server-side
//      auth middleware, never by client code.
//   3. No fabricated data: the contract describes shape, not content.
//   4. Errors are safe: error codes are closed, messages are user-safe,
//      internal errors are marked "logs only".
//   5. Category-aware without assuming schemas: rows are the existing
//      DiscoveryItem union from types.ts. No new row types.
//
// Relationship to other files:
//   * types.ts        — DiscoveryCategory, DiscoveryItem, DiscoveryResult,
//                        PaginationMeta, DiscoveryErrorCode variants
//   * query-builder.ts — DiscoveryQuery (the input to execute())
//   * This file       — the contract a provider must satisfy
//
// BLOCKERS (reported):
//   BC-DISCOVERY-15 — Searchable fields per category (BC-DISCOVERY-13) are
//                     still empty. Providers implementing execute() for
//                     categories with no searchable fields must reject or
//                     ignore keyword input — documented in DiscoveryWarning.
//   BC-DISCOVERY-16 — Auth middleware (server-side) does not yet exist in
//                     this codebase. The Actor type here is the contract
//                     that middleware will populate. Until it exists, no
//                     real authenticated request can be fulfilled.
// =============================================================================

import type {
  DiscoveryCategory,
  DiscoveryItem,
  DiscoveryResult,
  DiscoverySortOption,
  PaginationMeta,
  PaginationRequest,
} from "./types";
import type { DiscoveryQuery } from "./query-builder";

// =============================================================================
// EXECUTION CONTEXT — WHO IS ASKING, ON WHAT AUTHORITY
// =============================================================================

/**
 * The authenticated actor executing a discovery request.
 *
 * CRITICAL: `actor.userId` and `actor.roles` MUST originate from server-side
 * authentication (e.g., a verified JWT, a session from middleware). They MUST
 * NOT be accepted from client-supplied headers, query strings, or body
 * parameters. This type is a data shape, not a proof of identity.
 *
 * If a caller passes a hand-constructed Actor without server verification,
 * the provider MUST still enforce server-side row-level security. The
 * Actor is a convenience for scoping and logging — never the security
 * boundary itself.
 */
export interface DiscoveryActor {
  /** Verified user ID (from server-side auth). Never from the client. */
  readonly userId: string;
  /**
   * Roles granted to this user by the auth layer. Empty array = authenticated
   * but no special roles. Providers may use this to scope results (e.g.,
   * "admin" sees all projects, "customer" sees only their own).
   */
  readonly roles: readonly string[];
  /** Optional: the org/tenant this user belongs to, if applicable. */
  readonly organisationId?: string;
  /** Optional: user's display name for audit logs — never trusted for auth. */
  readonly displayName?: string;
}

/**
 * Execution context — carries identity (if any) and request correlation.
 *
 * Discriminated on `visibility`:
 *   * "public"        — anonymous request. No user identity accepted.
 *   * "authenticated" — request carries a verified actor.
 *
 * This shape is deliberate: it makes it impossible to accidentally pass a
 * userId to a public request, or to omit the actor for an authenticated one.
 */
export type DiscoveryExecutionContext =
  | {
      readonly visibility: "public";
      /**
       * Optional correlation ID for tracing a request across logs. Never
       * used for authentication.
       */
      readonly correlationId?: string;
    }
  | {
      readonly visibility: "authenticated";
      readonly actor: DiscoveryActor;
      /** Optional correlation ID for tracing. */
      readonly correlationId?: string;
    };

// =============================================================================
// ERRORS — CLOSED CODES, SAFE MESSAGES
// =============================================================================

/**
 * Machine-readable error codes. Closed union — adding a new code requires
 * updating this type, which forces every consumer's switch to be updated
 * (TypeScript exhaustive check).
 *
 * These map 1:1 onto the "safe error categories" the UI must distinguish:
 *   * invalid-request  → bad filters (already validated; shouldn't reach here)
 *   * unsupported-category → category not implemented
 *   * permission-denied   → row-level security rejected
 *   * not-found           → e.g., following a stale link
 *   * service-unavailable → transient; safe to retry
 *   * internal-error      → unexpected; logged, not exposed to user
 */
export type DiscoveryDataErrorCode =
  | "invalid-request"
  | "unsupported-category"
  | "permission-denied"
  | "not-found"
  | "service-unavailable"
  | "internal-error";

/**
 * A safe, user-facing error. The `message` is the ONLY thing the UI may
 * display. `internal` is for logging — never serialised to a client.
 */
export interface DiscoveryDataError {
  readonly kind: "error";
  readonly code: DiscoveryDataErrorCode;
  /** Human-readable, user-safe message. No SQL, no stack traces. */
  readonly message: string;
  /**
   * Internal detail — for server logs only. MUST NOT be sent to the client.
   * Typed as `unknown` because we genuinely don't know what shape the
   * underlying error takes (could be a PostgrestError, a Zod error, a network
   * error, etc.).
   */
  readonly internal?: unknown;
  /**
   * True if the client may safely retry without user intervention
   * (e.g., service-unavailable). False for errors that won't resolve on retry.
   */
  readonly retryable: boolean;
}

// =============================================================================
// WARNINGS — NON-FATAL NOTICES
// =============================================================================

/**
 * Non-fatal warnings returned alongside results. The UI may display these
 * as subtle notices (e.g., "Relevance sorting is not yet available; showing
 * newest first").
 */
export interface DiscoveryWarning {
  readonly code:
    | "sort-fallback"       // requested sort not implemented; fell back
    | "keyword-unsupported" // keyword passed but category has no searchable fields
    | "filter-dropped"      // filter was not applicable and was silently ignored
    | "partial-results";    // some categories failed; others succeeded
  /** User-safe message describing the warning. */
  readonly message: string;
  /** Optional field name the warning relates to (e.g., "sort", "keywords"). */
  readonly field?: string;
}

// =============================================================================
// RESULT — THE PROVIDER'S OUTPUT
// =============================================================================

/**
 * The result of executing a discovery query. Extends types.ts's
 * `DiscoveryResult` with execution metadata (warnings, timing).
 *
 * The `data` field is the SAME discriminated union used elsewhere in
 * discovery (DiscoverySuccess | DiscoveryEmpty | DiscoveryError). Consumers
 * that already handle that union need no new branches — they just get
 * richer metadata alongside it.
 */
export interface DiscoveryDataResult {
  /**
   * The result envelope from types.ts. Success, empty, or error — the caller
   * switches on `data.kind` exactly as before.
   */
  readonly data: DiscoveryResult;
  /**
   * Non-fatal warnings. Absent when there are none. Ordering is
   * not guaranteed — the UI should sort by severity if it cares.
   */
  readonly warnings?: readonly DiscoveryWarning[];
  /**
   * Optional timing info for observability. Present only when the provider
   * measures it (e.g., in development or with a feature flag).
   */
  readonly timing?: {
    readonly totalMs: number;
    /** Optional breakdown for debugging slow queries. */
    readonly stages?: Readonly<Record<string, number>>;
  };
}

// =============================================================================
// COUNT RESULT — OPTIONAL SEPARATE CALL
// =============================================================================

/**
 * Result of a standalone count request. Present only when the provider
 * implements the optional `count` method.
 *
 * `totalCount: null` means "count is not cheaply available" — the UI must
 * handle it (e.g., "20+ results" instead of "247 results").
 */
export interface DiscoveryCountResult {
  readonly kind: "ok" | "error";
  readonly totalCount: number | null;
  readonly error?: DiscoveryDataError;
}

// =============================================================================
// THE PROVIDER INTERFACE
// =============================================================================

/**
 * The contract every discovery data provider must satisfy.
 *
 * IMPORTANT: This is NOT a database interface. It's a domain interface. An
 * implementation must:
 *   1. Accept a `DiscoveryQuery` (from query-builder.ts).
 *   2. Accept a `DiscoveryExecutionContext` (constructed by server middleware).
 *   3. Map the query to its own data store (Supabase, Postgres, Elasticsearch,
 *      an in-memory cache — anything).
 *   4. Return a `DiscoveryDataResult` with rows matching DiscoveryItem.
 *   5. Enforce its OWN authorization (row-level security, policies). The
 *      context's actor is a HINT, not a permission grant.
 *
 * Implementations MUST NOT:
 *   * Throw — all failures must be returned as `DiscoveryDataError`.
 *   * Trust `actor.userId` if the execution context wasn't server-built.
 *   * Leak internal errors into `message`.
 *   * Return records that violate RLS even if the actor's roles suggest they
 *     might have access — the DATABASE enforces, not the interface.
 */
export interface DiscoveryDataProvider {
  /**
   * Execute a discovery query for a single category.
   *
   * The generic `C` ties the query's category to the returned rows — a caller
   * passing `category: "properties"` gets `DiscoveryItem[]` which they then
   * narrow with `item.category === "properties"` (the standard discriminated
   * union pattern). This gives type safety without inventing 7 near-identical
   * method signatures.
   */
  execute<C extends DiscoveryCategory>(
    query: DiscoveryQuery & { readonly category: C },
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /**
   * OPTIONAL: fetch a total count for a query.
   *
   * Providers that can compute counts cheaply (e.g., via Postgres COUNT OVER
   * in the same query) should populate `pagination.totalCount` in the execute
   * result instead of requiring a separate call. This method exists for
   * providers where counting requires a distinct query and the caller wants
   * to defer it (e.g., "show 20+ until the user requests full count").
   */
  count?<C extends DiscoveryCategory>(
    query: DiscoveryQuery & { readonly category: C },
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryCountResult>;
}

// =============================================================================
// CATEGORY-AWARE HELPERS (TYPE-LEVEL)
// =============================================================================
// These are not implementations — they're type predicates for the provider's
// implementation to use when narrowing.

/**
 * Extract the row type for a given category.
 *   RowOfCategory<"properties"> === PropertyDiscoveryItem
 * Useful for implementations that want to map DB rows → DiscoveryItem.
 */
export type RowOfCategory<C extends DiscoveryCategory> = Extract<
  DiscoveryItem,
  { category: C }
>;

/**
 * Extract the concrete filter type for a given category, using the
 * category-scoped query from types.ts.
 */
export type FiltersOfCategory<C extends DiscoveryCategory> = Extract<
  import("./types").CategoryDiscoveryQuery,
  { category: C }
>["filters"];

// =============================================================================
// TYPE GUARDS FOR PROVIDERS
// =============================================================================

/**
 * Type guard: does this result represent a successful fetch with items?
 */
export function isDataSuccess(
  result: DiscoveryDataResult
): result is DiscoveryDataResult & {
  data: Extract<DiscoveryResult, { kind: "success" }>;
} {
  return result.data.kind === "success";
}

/**
 * Type guard: does this result represent an error?
 */
export function isDataError(
  result: DiscoveryDataResult
): result is DiscoveryDataResult & {
  data: Extract<DiscoveryResult, { kind: "error" }>;
} {
  return result.data.kind === "error";
}

/**
 * Type guard: does this result represent an empty result set?
 */
export function isDataEmpty(
  result: DiscoveryDataResult
): result is DiscoveryDataResult & {
  data: Extract<DiscoveryResult, { kind: "empty" }>;
} {
  return result.data.kind === "empty";
}

// =============================================================================
// SORT FALLBACK HELPER
// =============================================================================
// Providers commonly need to fall back from unsupported sorts. This helper
// encapsulates the policy in one place so every provider behaves the same.

/**
 * Given a requested sort and a category's valid sorts (from types.ts),
 * return the sort the provider should actually use, plus an optional warning
 * if a fallback occurred.
 *
 * The fallback chain is: requested → "newest" → "relevance" (always valid).
 */
export function resolveSortWithFallback(
  requested: DiscoverySortOption,
  validSorts: readonly DiscoverySortOption[]
): {
  readonly sort: DiscoverySortOption;
  readonly warning: DiscoveryWarning | null;
} {
  if (validSorts.includes(requested)) {
    return { sort: requested, warning: null };
  }
  if (validSorts.includes("newest")) {
    return {
      sort: "newest",
      warning: {
        code: "sort-fallback",
        field: "sort",
        message: `"${requested}" is not available for this category. Showing newest first.`,
      },
    };
  }
  // "relevance" is guaranteed valid for every category per types.ts.
  return {
    sort: "relevance",
    warning: {
      code: "sort-fallback",
      field: "sort",
      message: `"${requested}" is not available. Showing by relevance.`,
    },
  };
}

// =============================================================================
// PAGINATION HELPERS
// =============================================================================

/**
 * Compute the next pagination request from a result envelope.
 * Convenience for the UI layer — never called by the provider itself.
 *
 * Returns null when there is no next page.
 */
export function nextPagination(
  pagination: PaginationMeta
): PaginationRequest | null {
  if (pagination.isLastPage || pagination.nextCursor === null) return null;
  return {
    cursor: pagination.nextCursor,
    limit: pagination.appliedLimit,
  };
}