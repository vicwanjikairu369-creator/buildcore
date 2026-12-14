// =============================================================================
// BUILDCORE SOLUTIONS — Universal Discovery API Endpoint
//
// GET /api/discovery
//
// Single public endpoint for BuildCore's Universal Discovery. Parses URL
// query parameters into a structured DiscoveryRequest, then delegates ALL
// validation, query construction, and data retrieval to the discovery
// service (features/discovery/discovery-service.ts).
//
// This route does NOT duplicate discovery logic. It is a thin adapter:
//   URL params → DiscoveryRequest → discover() → HTTP response.
//
// CURRENT OPERATIONAL STATUS:
//   Professional requests use the secure public-professional view. Categories
//   without verified data sources return an explicit service error.
//
// AUTHENTICATION STATUS:
//   No server-side auth middleware exists yet (BC-DISCOVERY-16). This route
//   currently constructs a `public` execution context only. When middleware
//   is ready, replace the marked TODO section to build an `authenticated`
//   context from the verified session.
//
// RATE LIMITING STATUS:
//   No rate limiter is configured. Per the implementation instructions, we
//   do NOT invent one. The marked TODO shows where to add it once available.
//
// Design principles:
//   1. Adapter, not engine: no validation, no query-building, no dispatch.
//      Everything is delegated to `discover()`.
//   2. Paranoid parsing: URL is untrusted; every param is strict-coerced.
//   3. Honest responses: 503 for unimplemented repo, not fake 200s.
//   4. No secrets: safe messages only in responses; internal details
//      optionally logged, never serialized.
//   5. Public-by-default: no user context is trusted until middleware exists.
//
// Relationship to other files:
//   * features/discovery/discovery-service.ts — discover()
//   * features/discovery/types.ts             — DiscoveryCategory, sort options
//   * features/discovery/data-access-types.ts — DiscoveryExecutionContext
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import type {
  DiscoveryCategory,
  DiscoverySortOption,
} from "@/features/discovery/types";
import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_SORT_OPTIONS,
} from "@/features/discovery/types";
import type { DiscoveryExecutionContext } from "@/features/discovery/data-access-types";
import {
  discover,
  type DiscoveryRequest,
  type DiscoveryServiceResult,
} from "@/features/discovery/discovery-service";

// =============================================================================
// CONSTANTS
// =============================================================================

/** Maximum length of the `q` keyword parameter. */
const MAX_QUERY_LENGTH = 200;

/** Default page size when `limit` is omitted. */
const DEFAULT_LIMIT = 20;

/** Maximum page size. Anything larger is silently clamped. */
const MAX_LIMIT = 50;

// =============================================================================
// SAFE PARSERS
// =============================================================================

function parseLimit(raw: string | null): number {
  if (raw === null) return DEFAULT_LIMIT;
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_LIMIT;
  const floored = Math.floor(n);
  if (floored < 1) return DEFAULT_LIMIT;
  if (floored > MAX_LIMIT) return MAX_LIMIT;
  return floored;
}

function parseSort(raw: string | null): DiscoverySortOption | undefined {
  if (raw === null) return undefined;
  return (DISCOVERY_SORT_OPTIONS as readonly string[]).includes(raw)
    ? (raw as DiscoverySortOption)
    : undefined;
}

function parseCategory(raw: string | null): DiscoveryCategory | null {
  if (raw === null) return null;
  return (DISCOVERY_CATEGORIES as readonly string[]).includes(raw)
    ? (raw as DiscoveryCategory)
    : null;
}

/**
 * Split the `?a=1&b=2&a=3` case where `a` is a repeated param.
 * Returns the array of values, or a single value if there's only one.
 */
function collapseParam(values: string[]): string | string[] {
  if (values.length === 1) return values[0] ?? "";
  return values;
}

// =============================================================================
// FILTER EXTRACTION
// =============================================================================

/**
 * Extract category-specific filter candidates from the URL.
 *
 * This is intentionally naive: every param that isn't reserved is treated as
 * a candidate. The discovery service's validateFilters() layer is responsible
 * for rejecting unknown keys — that's the correct separation of concerns.
 *
 * Special handling:
 *   * `location` — passes through as a string. validateFilters() converts
 *     to { city } if the category uses a location filter.
 *   * Repeated params (e.g., `role=x&role=y`) are collapsed into arrays —
 *     exactly what multiselect filters expect.
 */
function extractFilterCandidates(url: URL): Record<string, unknown> {
  const filters: Record<string, unknown> = {};
  const grouped = new Map<string, string[]>();

  for (const [key, value] of url.searchParams.entries()) {
    if (key === "q" || key === "category" || key === "sort" || key === "limit") {
      continue;
    }
    if (key === "cursor" || key === "page") {
      continue;
    }
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(value);
  }

  for (const [key, values] of grouped) {
    filters[key] = collapseParam(values);
  }

  return filters;
}

// =============================================================================
// CONTEXT CONSTRUCTION
// =============================================================================

/**
 * Build the execution context for this request.
 *
 * CURRENT IMPLEMENTATION: public-only. No user identity is trusted because
 * no server-side auth middleware exists yet (BC-DISCOVERY-16).
 *
 * When middleware is available, replace this function with one that:
 *   1. Reads the verified session from cookies (via the middleware's helper).
 *   2. If a session exists, builds `{ visibility: "authenticated", actor }`.
 *   3. Otherwise falls back to `{ visibility: "public" }`.
 *
 * MUST NOT read user identity from headers, query params, or cookies that
 * haven't been verified by server-side code.
 */
function buildExecutionContext(_request: NextRequest): DiscoveryExecutionContext {
  // Public discovery remains public-only until category-specific identity
  // constraints are required. The repository applies publication RLS/views.
  return { visibility: "public" };
}

// =============================================================================
// RESPONSE SERIALIZATION
// =============================================================================

interface ApiErrorBody {
  readonly ok: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly retryable: boolean;
    readonly issues?: readonly {
      readonly field: string;
      readonly code: string;
      readonly message: string;
    }[];
  };
}

interface ApiSuccessBody {
  readonly ok: true;
  readonly category: DiscoveryCategory;
  readonly data: {
    readonly kind: "success" | "empty";
    readonly items: readonly unknown[];
    readonly pagination: unknown;
    readonly appliedFilters: unknown;
    readonly appliedSort: string;
    readonly reason?: string;
  };
  readonly warnings?: readonly {
    readonly field: string;
    readonly message: string;
  }[];
}

function serializeSuccess(result: DiscoveryServiceResult): {
  status: number;
  body: ApiSuccessBody | ApiErrorBody;
} {
  if (result.ok) {
    // Success or empty — both are valid.
    const inner = result.result;

    if (inner.kind === "success" || inner.kind === "empty") {
      return {
        status: 200,
        body: {
          ok: true,
          category: result.category,
          data: {
            kind: inner.kind,
            items: inner.kind === "success" ? inner.items : [],
            pagination: inner.pagination,
            appliedFilters: inner.appliedFilters,
            appliedSort: inner.appliedSort,
            ...(inner.kind === "empty" ? { reason: inner.reason } : {}),
          },
          warnings:
            result.warnings.length > 0
              ? result.warnings.map((w) => ({
                  field: w.field,
                  message: w.message,
                }))
              : undefined,
        },
      };
    }

    // inner.kind === "error" shouldn't reach here because the service
    // wraps repository errors into DiscoveryServiceError. But defensive:
    return {
      status: 500,
      body: {
        ok: false,
        error: {
          code: "service-error",
          message: "An unexpected error occurred.",
          retryable: false,
        },
      },
    };
  }

  // --- Error paths ---
  if (result.kind === "unavailable") {
    // The discovery repository is still the stub. Honest 503.
    return {
      status: 503,
      body: {
        ok: false,
        error: {
          code: "service-unavailable",
          message: result.message,
          retryable: false,
        },
      },
    };
  }

  // DiscoveryServiceError — map its code to HTTP status
  const statusByCode: Record<typeof result.code, number> = {
    "invalid-category": 400,
    "invalid-input": 400,
    "invalid-query": 400,
    "permission-denied": 403,
    "service-error": result.retryable ? 503 : 500,
  };

  return {
    status: statusByCode[result.code],
    body: {
      ok: false,
      error: {
        code: result.code,
        message: result.message,
        retryable: result.retryable,
        issues:
          result.issues.length > 0
            ? result.issues.map((i) => ({
                field: i.field,
                code: i.code,
                message: i.message,
              }))
            : undefined,
      },
    },
  };
}

// =============================================================================
// GET HANDLER
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  // ---------------------------------------------------------------------------
  // Rate limiting — INTENTIONALLY OMITTED
  // ---------------------------------------------------------------------------
  // TODO(rate-limit): wire in an existing rate limiter here once configured.
  // Do NOT invent an in-memory limiter — it fails in serverless and provides
  // no protection across instances.

  // ---------------------------------------------------------------------------
  // Parse URL params
  // ---------------------------------------------------------------------------
  const url = request.nextUrl;

  // --- category (required) ---
  const category = parseCategory(url.searchParams.get("category"));
  if (category === null) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-category",
          message:
            "The `category` parameter is required and must be one of: " +
            DISCOVERY_CATEGORIES.join(", ") +
            ".",
          retryable: false,
        },
      },
      { status: 400 }
    );
  }

  // --- q (keyword — optional) ---
  const rawQ = url.searchParams.get("q");
  if (rawQ !== null && rawQ.length > MAX_QUERY_LENGTH) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-input",
          message: `The \`q\` parameter must be ${MAX_QUERY_LENGTH} characters or fewer.`,
          retryable: false,
        },
      },
      { status: 400 }
    );
  }

  // --- sort (optional) ---
  const sort = parseSort(url.searchParams.get("sort"));
  if (url.searchParams.get("sort") !== null && sort === undefined) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-input",
          message:
            `The \`sort\` parameter must be one of: ` +
            DISCOVERY_SORT_OPTIONS.join(", ") +
            ".",
          retryable: false,
        },
      },
      { status: 400 }
    );
  }

  // --- limit (optional) ---
  const limit = parseLimit(url.searchParams.get("limit"));

  // --- cursor (optional — opaque string from a prior response) ---
  const cursor = url.searchParams.get("cursor");

  // --- page (optional — NOT YET SUPPORTED; explicitly rejected to avoid
  //     silently ignoring user intent) ---
  if (url.searchParams.get("page") !== null) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-input",
          message:
            "Page-based pagination is not supported. Use the `cursor` parameter from a previous response instead.",
          retryable: false,
        },
      },
      { status: 400 }
    );
  }

  // ---------------------------------------------------------------------------
  // Build the discovery request
  // ---------------------------------------------------------------------------
  const filterCandidates = extractFilterCandidates(url);

  // Merge `q` into the filter payload if present. The discovery service's
  // validateFilters() will accept it because `query` is a defined key in
  // CommonDiscoveryFilters.
  if (rawQ !== null) {
    filterCandidates.query = rawQ;
  }

  const discoveryRequest: DiscoveryRequest = {
    category,
    filters: filterCandidates,
    sort,
    pagination: {
      cursor: cursor ?? null,
      limit,
    },
  };

  // ---------------------------------------------------------------------------
  // Build execution context (public-only until auth middleware exists)
  // ---------------------------------------------------------------------------
  const context = buildExecutionContext(request);

  // ---------------------------------------------------------------------------
  // Execute discovery
  // ---------------------------------------------------------------------------
  let result: DiscoveryServiceResult;
  try {
    result = await discover(discoveryRequest, context);
  } catch (err) {
    // The service is designed never to throw — but if it does, respond 500
    // with a safe message. Log the internal error via console for debugging.
    console.error("[discovery] Service threw unexpectedly", {
      category,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "service-error",
          message: "Discovery is temporarily unavailable. Please try again.",
          retryable: true,
        },
      },
      { status: 503 }
    );
  }

  // ---------------------------------------------------------------------------
  // Serialize the response
  // ---------------------------------------------------------------------------
  const { status, body } = serializeSuccess(result);

  // Log retryable service errors so they surface in monitoring.
  if (!result.ok && result.kind === "error" && result.code === "service-error") {
    console.error("[discovery] Service error", {
      category,
      retryable: result.retryable,
      // Never log `internal` — it may contain sensitive details.
    });
  }

  return NextResponse.json(body, { status });
}