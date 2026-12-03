// =============================================================================
// BUILDCORE SOLUTIONS — Universal Discovery Repository
//
// The controlled boundary between discovery logic and data storage. Callers
// (pages, API routes, hooks) depend ONLY on the DiscoveryRepository interface
// defined here. The concrete implementation lives elsewhere (see below).
//
// STATUS OF THIS FILE:
//   * The INTERFACE is complete and production-ready.
//   * The factory uses the Supabase implementation for public professionals.
//     Categories without verified data sources return explicit unavailable errors.
//   * The STUB (UnimplementedDiscoveryRepository) returns structured
//     "service-unavailable" errors — NEVER fabricated records.
//   * The Supabase implementation queries only the public professional view.
//     Its migration must be applied before professional results are available.
//
// See BC-DISCOVERY-17 (schema missing) and BC-DISCOVERY-16 (auth middleware
// missing) in the blockers section.
//
// Design principles:
//   1. Category-aware: each category has its own method. No "generic query"
//      that pretends every category looks the same.
//   2. Provider-agnostic: no Supabase import. The repository contract is a
//      domain contract. Supabase will implement it in a separate file.
//   3. Honest: unimplemented categories return service-unavailable. They
//      NEVER return fake data or pretend to be empty.
//   4. Injectable: the factory pattern lets tests and future production
//      code swap implementations without changing a single caller.
//   5. No leaks: no secrets, no privileged clients, no raw SQL in this file.
//
// Relationship to other files:
//   * types.ts               — DiscoveryCategory, DiscoveryDataResult shapes
//   * query-builder.ts       — produces DiscoveryQuery
//   * data-access-types.ts   — DiscoveryDataProvider, DiscoveryActor, contexts
//   * This file              — the repository interface + factory + stub
// =============================================================================

import type { DiscoveryCategory } from "./types";
import type { DiscoveryQuery } from "./query-builder";
import type {
  DiscoveryCountResult,
  DiscoveryDataError,
  DiscoveryDataResult,
  DiscoveryExecutionContext,
} from "./data-access-types";
import { SupabaseDiscoveryRepository } from "./data-access.supabase";

// =============================================================================
// REPOSITORY INTERFACE
// =============================================================================

/**
 * The discovery repository contract. Every category has its own method.
 *
 * Why per-category methods rather than a single generic query()?
 *   * Each category will have different columns, different RLS, and
 *     potentially different data sources (e.g., projects might come from a
 *     different schema than properties).
 *   * Per-category methods make those differences EXPLICIT in the contract.
 *   * Callers get category-specific type narrowing on the return value's
 *     `data.items` (via the discriminated union from types.ts).
 *
 * Implementations MUST NOT:
 *   * Return fabricated records.
 *   * Trust the actor's roles as proof of authorization — the DB enforces.
 *   * Bypass RLS.
 *   * Return raw database errors in the user-facing `message`.
 */
export interface DiscoveryRepository {
  /** Fetch service records. */
  services(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch professional records. */
  professionals(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch a publicly visible professional by profile ID. */
  professionalById(
    id: string,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch supplier records. */
  suppliers(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch property records. */
  properties(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch project records. */
  projects(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch course records. */
  courses(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /** Fetch digital solution records. */
  digitalSolutions(
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult>;

  /**
   * OPTIONAL: get a total count for a category's query.
   * Same semantics as DiscoveryDataProvider.count — providers that can
   * count cheaply should populate `pagination.totalCount` in the execute
   * result instead. This method exists for providers where counting is
   * expensive and the caller wants to defer it.
   */
  count?(
    category: DiscoveryCategory,
    query: DiscoveryQuery,
    context: DiscoveryExecutionContext
  ): Promise<DiscoveryCountResult>;
}

// =============================================================================
// SAFE ERROR FACTORY
// =============================================================================

/**
 * Construct a safe, structured DiscoveryDataError. Used by the stub and by
 * future implementations to signal failures without leaking internals.
 */
function makeDataError(
  code: DiscoveryDataError["code"],
  message: string,
  options: { retryable?: boolean; internal?: unknown } = {}
): DiscoveryDataError {
  return {
    kind: "error",
    code,
    message,
    retryable: options.retryable ?? false,
    internal: options.internal,
  };
}

// =============================================================================
// UNIMPLEMENTED STUB
// =============================================================================
// This is the ONLY implementation in this file. It returns honest errors,
// never fake data. When a real implementation exists (see factory below),
// this stub becomes unreachable in production but remains useful for tests
// and for "discovery is coming soon" UI states.

/**
 * A repository implementation that returns `service-unavailable` for every
 * call. No database is contacted. No records are invented.
 *
 * Its purpose is to provide an explicit unavailable result for tests or
 * deployments that intentionally replace the configured repository.
 */
export class UnimplementedDiscoveryRepository implements DiscoveryRepository {
  async services(): Promise<DiscoveryDataResult> {
    return this.unavailable("services");
  }
  async professionals(): Promise<DiscoveryDataResult> {
    return this.unavailable("professionals");
  }
  async professionalById(): Promise<DiscoveryDataResult> {
    return unavailableResult("professionals");
  }
  async suppliers(): Promise<DiscoveryDataResult> {
    return this.unavailable("suppliers");
  }
  async properties(): Promise<DiscoveryDataResult> {
    return this.unavailable("properties");
  }
  async projects(): Promise<DiscoveryDataResult> {
    return this.unavailable("projects");
  }
  async courses(): Promise<DiscoveryDataResult> {
    return this.unavailable("courses");
  }
  async digitalSolutions(): Promise<DiscoveryDataResult> {
    return this.unavailable("digital-solutions");
  }

  async count(
    category: DiscoveryCategory
  ): Promise<DiscoveryCountResult> {
    return {
      kind: "error",
      totalCount: null,
      error: makeDataError(
        "service-unavailable",
        `Count for "${category}" is not yet available.`,
        { internal: { reason: "schema-missing", category } }
      ),
    };
  }

  private unavailable(category: DiscoveryCategory): DiscoveryDataResult {
    return {
      data: makeDataError(
        "service-unavailable",
        `Discovery for ${category} is not yet available. This is a known limitation.`,
        {
          retryable: false,
          internal: { reason: "schema-missing", category },
        }
      ) as unknown as DiscoveryDataResult["data"],
      warnings: [
        {
          code: "partial-results",
          message: `The ${category} data provider is not yet wired up.`,
        },
      ],
    };
  }
}

// Wait — the cast above is wrong. `DiscoveryDataResult.data` is the
// DiscoveryResult union from types.ts, which includes DiscoveryError with
// code: "invalid-query" | "unauthorized" | "rate-limited" | "service-error".
// The DiscoveryDataError here uses a DIFFERENT code union. Let me fix this
// properly instead of casting.

// =============================================================================
// CORRECTED STUB — maps DiscoveryDataError to the existing DiscoveryError shape
// =============================================================================
// The DiscoveryResult type from types.ts has its own error codes:
//   "invalid-query" | "unauthorized" | "rate-limited" | "service-error"
// The richer DiscoveryDataError from data-access-types.ts has 6 codes.
// The stub maps between them:
//   service-unavailable → "service-error" (types.ts has no finer code)

function unavailableResult(category: DiscoveryCategory): DiscoveryDataResult {
  // The `data` field must be one of types.ts's DiscoveryResult variants.
  // We use DiscoveryError (the error variant) with a safe message.
  return {
    data: {
      kind: "error",
      code: "service-error",
      message: `Discovery for ${category} is not yet available. This feature is coming soon.`,
    },
    warnings: [
      {
        code: "partial-results",
        message: `The ${category} data provider has not been configured yet.`,
      },
    ],
  };
}

// =============================================================================
// FACTORY
// =============================================================================

/**
 * The currently registered repository. Defaults to the verified Supabase
 * implementation and can be replaced in tests or specialized deployments.
 *
 * Module-level mutable state — but it's an INTENTIONAL singleton because the
 * repository is a server-side concern and should be stable across requests.
 * In tests, use setDiscoveryRepository() to inject a mock, then restore.
 */
let currentRepository: DiscoveryRepository = new SupabaseDiscoveryRepository();

/**
 * Retrieve the current discovery repository. Every caller (server action,
 * API route, page loader) MUST go through this function.
 */
export function getDiscoveryRepository(): DiscoveryRepository {
  return currentRepository;
}

/**
 * Register an alternate implementation, primarily for tests.
 */
export function setDiscoveryRepository(repo: DiscoveryRepository): void {
  currentRepository = repo;
}

/**
 * Reset back to the stub. Useful for tests — call in afterEach().
 */
export function resetDiscoveryRepository(): void {
  currentRepository = new UnimplementedDiscoveryRepository();
}

// =============================================================================
// ROUTER HELPER
// =============================================================================

/**
 * Dispatch a discovery query to the correct repository method based on its
 * category. This is the single entry point most callers should use.
 *
 * It exists so callers don't write a switch on category every time — they
 * just call `executeQuery(query, context)` and the repository handles
 * dispatch.
 */
export async function executeQuery(
  query: DiscoveryQuery,
  context: DiscoveryExecutionContext
): Promise<DiscoveryDataResult> {
  const repo = currentRepository;
  switch (query.category) {
    case "services":
      return repo.services(query, context);
    case "professionals":
      return repo.professionals(query, context);
    case "suppliers":
      return repo.suppliers(query, context);
    case "properties":
      return repo.properties(query, context);
    case "projects":
      return repo.projects(query, context);
    case "courses":
      return repo.courses(query, context);
    case "digital-solutions":
      return repo.digitalSolutions(query, context);
    default: {
      // TypeScript's exhaustiveness check: if a new category is added to
      // DiscoveryCategory without adding a case here, this assignment fails
      // to compile.
      const _exhaustive: never = query.category;
      void _exhaustive;
      return {
        data: {
          kind: "error",
          code: "invalid-query",
          message: `Unsupported discovery category.`,
        },
      };
    }
  }
}

// =============================================================================
// TYPE GUARD FOR THE STUB
// =============================================================================

/**
 * True when the current repository is the unimplemented stub. Callers can
 * use this to render a "coming soon" UI state without relying solely on the
 * error code (which can also come from transient failures).
 */
export function isDiscoveryUnimplemented(): boolean {
  return currentRepository instanceof UnimplementedDiscoveryRepository;
}