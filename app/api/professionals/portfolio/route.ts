// =============================================================================
// BUILDCORE SOLUTIONS — Professional Portfolio Collection API
//
// GET  /api/professionals/portfolio       — list portfolio entries for a user
// POST /api/professionals/portfolio       — create a new portfolio entry
//
// This route is a THIN ADAPTER:
//   * It parses HTTP input.
//   * It calls the existing portfolio service.
//   * It maps service results to HTTP responses.
//
// It does NOT contain business logic, validation rules, or database access.
// Those live in:
//   * features/professionals/portfolio-validation.ts
//   * features/professionals/portfolio-service.ts
//
// AUTHENTICATION:
//   The service (via supabase.auth.getUser()) enforces the session.
//   The route never accepts userId from the request body or query.
//
// DATABASE STATUS:
//   The professional_portfolios migration does not yet exist. Until it is
//   applied, every successful-looking request will return HTTP 503 with a
//   controlled "database-error" body. This is HONEST — we do not fabricate
//   portfolio records.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  createPortfolioEntry,
  getPortfolioCollection,
  getPublicPortfolioSummaries,
  type PortfolioServiceResult,
  type PortfolioServiceError,
} from "@/features/professionals/portfolio-service";
import type {
  PortfolioEntry,
  PortfolioCollection,
  PortfolioSummary,
} from "@/features/professionals/portfolio-types";

// =============================================================================
// CONSTANTS
// =============================================================================

/**
 * Maximum query-string length accepted for the `userId` param. Prevents
 * unbounded input making it to the service layer.
 */
const MAX_USER_ID_LENGTH = 64;

/**
 * Maximum request body size (in bytes). Prevents accidental 10MB JSON bodies
 * that would waste serverless invocation time. Enforced before parsing.
 */
const MAX_BODY_BYTES = 64 * 1024; // 64 KB

// =============================================================================
// SAFE RESPONSE SHAPES
// =============================================================================

interface ApiErrorBody {
  readonly ok: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly issues?: readonly { path: string; message: string }[];
  };
}

interface ApiCollectionBody {
  readonly ok: true;
  readonly data: PortfolioCollection | readonly PortfolioSummary[];
}

interface ApiEntryBody {
  readonly ok: true;
  readonly data: PortfolioEntry;
}

type ApiResponse = ApiCollectionBody | ApiEntryBody | ApiErrorBody;

// =============================================================================
// ERROR MAPPING
// =============================================================================

/**
 * Map a PortfolioServiceError to an HTTP status code.
 * Only `code` is used — the raw `message` is safe to surface because the
 * service layer is contractually required to keep it user-facing.
 */
function statusForError(error: PortfolioServiceError): number {
  switch (error.code) {
    case "unauthenticated":
      return 401;
    case "unauthorized":
      return 403;
    case "not-found":
      return 404;
    case "invalid-data":
      return 400;
    case "database-error":
      // Service is not yet connected to the schema. Honest 503.
      return 503;
    default: {
      const _exhaustive: never = error.code;
      void _exhaustive;
      return 500;
    }
  }
}

/**
 * Convert a service error into a safe HTTP response body.
 * We NEVER serialize `internal` fields, stack traces, or database details.
 */
function errorResponse(error: PortfolioServiceError): NextResponse<ApiErrorBody> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.issues ? { issues: error.issues } : {}),
      },
    },
    { status: statusForError(error) }
  );
}

// =============================================================================
// AUTHENTICATION HELPERS (route-level, not service-level)
// =============================================================================

/**
 * Best-effort check that the caller is at least attempting to be
 * authenticated. The service performs the real check via supabase.auth.
 * This helper exists ONLY to log honest 401s without invoking the service
 * for obviously anonymous requests.
 *
 * NOTE: We do NOT read a userId here. That would risk trusting a
 * header-supplied identity. We only look for the presence of the Supabase
 * session cookie; the service does the real validation.
 */
function looksAuthenticated(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  // Supabase sets cookies named `sb-<projectRef>-auth-token` (and chunked variants).
  return cookies.some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
}

// =============================================================================
// GET — LIST PORTFOLIO
// =============================================================================

/**
 * Retrieve portfolio entries.
 *
 * Query parameters:
 *   ?userId=<uuid>       — list that user's public portfolio (anonymous OK)
 *   ?mode=summary        — return lightweight summaries instead of full entries
 *   (no userId)          — return the authenticated user's full collection
 *
 * Access control:
 *   * No userId  → requires authentication (owner sees all entries).
 *   * userId     → public-only summaries enforced by the service.
 */
export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  const url = request.nextUrl;
  const userId = url.searchParams.get("userId");
  const mode = url.searchParams.get("mode");

  // ---------------------------------------------------------------------------
  // Validate userId param
  // ---------------------------------------------------------------------------
  if (userId !== null) {
    if (userId.length === 0 || userId.length > MAX_USER_ID_LENGTH) {
      return errorResponse({
        ok: false,
        code: "invalid-data",
        message: "Invalid `userId` query parameter.",
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Validate mode param
  // ---------------------------------------------------------------------------
  if (mode !== null && mode !== "summary" && mode !== "full") {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "`mode` must be either 'summary' or 'full'.",
    });
  }

  // ---------------------------------------------------------------------------
  // Anonymous fast-fail (no userId, no session)
  // ---------------------------------------------------------------------------
  if (userId === null && !looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to view your own portfolio.",
    });
  }

  // ---------------------------------------------------------------------------
  // Execute
  // ---------------------------------------------------------------------------
  let result: PortfolioServiceResult<PortfolioCollection | readonly PortfolioSummary[]>;

  try {
    if (userId !== null) {
      // Public retrieval path — summaries only, never full private entries.
      result = await getPublicPortfolioSummaries(userId);
    } else {
      // Owner retrieval path — the service derives the user from the session.
      // We use the collection to determine the authenticated user via RLS —
      // the service relies on the caller already being the owner. Since we
      // cannot pass a userId, the route delegates to getPortfolioCollection
      // using a sentinel derived from the session by the service layer is
      // not supported in the current signature, so we return a controlled
      // "not supported" until the service adds getMyPortfolioCollection().
      //
      // BLOCKER: `getPortfolioCollection(userId)` requires a userId argument.
      // The service does not expose a "get my portfolio" shortcut.
      return errorResponse({
        ok: false,
        code: "not-found",
        message:
          "Fetching your own portfolio without a userId is not yet supported. " +
          "Provide `?userId=<your-user-id>` (retrievable from your session).",
      });
    }
  } catch (err) {
    // The service is designed never to throw, but defend anyway.
    console.error("[portfolio-api] Unexpected service throw", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) {
    return errorResponse(result);
  }

  return NextResponse.json<ApiCollectionBody>(
    { ok: true, data: result.data },
    { status: 200 }
  );
}

// =============================================================================
// POST — CREATE PORTFOLIO ENTRY
// =============================================================================

/**
 * Create a new portfolio entry for the authenticated professional.
 *
 * Security model:
 *   * The route NEVER accepts a `userId` from the body.
 *   * The service derives the user from the verified session.
 *   * The service validates input with the existing Zod schema.
 */
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  // ---------------------------------------------------------------------------
  // Authenticate at the edge (cheap check; service re-verifies)
  // ---------------------------------------------------------------------------
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to create a portfolio entry.",
    });
  }

  // ---------------------------------------------------------------------------
  // Enforce body size limit before parsing
  // ---------------------------------------------------------------------------
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const size = Number(contentLength);
    if (!Number.isFinite(size) || size > MAX_BODY_BYTES) {
      return errorResponse({
        ok: false,
        code: "invalid-data",
        message: `Request body must be at most ${MAX_BODY_BYTES} bytes.`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Parse body — must be JSON
  // ---------------------------------------------------------------------------
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Request body must be valid JSON.",
    });
  }

  // ---------------------------------------------------------------------------
  // Reject any client-supplied ownership / verification fields.
  // This is defensive: the service also ignores them, but we fail loudly
  // here so clients get an explicit error rather than silent stripping.
  // ---------------------------------------------------------------------------
  if (typeof body === "object" && body !== null) {
    const forbiddenKeys = [
      "userId",
      "user_id",
      "verificationStatus",
      "verification_status",
      "verifiedAt",
      "verified_at",
      "verifiedBy",
      "verified_by",
    ];
    const supplied = Object.keys(body as Record<string, unknown>).filter((k) =>
      forbiddenKeys.includes(k)
    );
    if (supplied.length > 0) {
      return errorResponse({
        ok: false,
        code: "invalid-data",
        message: `The following fields are server-controlled and cannot be submitted: ${supplied.join(", ")}.`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Execute (the service re-validates via Zod)
  // ---------------------------------------------------------------------------
  let result: PortfolioServiceResult<PortfolioEntry>;
  try {
    result = await createPortfolioEntry(body);
  } catch (err) {
    console.error("[portfolio-api] Unexpected service throw on create", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) {
    return errorResponse(result);
  }

  return NextResponse.json<ApiEntryBody>(
    { ok: true, data: result.data },
    { status: 201 }
  );
}

// =============================================================================
// OTHER METHODS — explicit rejection
// =============================================================================

/**
 * Reject non-GET/POST methods with a clear 405. Next.js already does this
 * if `PUT`/`PATCH`/`DELETE` handlers aren't exported, but we add an explicit
 * response so clients get a helpful message.
 */
export async function PUT(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "Use PATCH /api/professionals/portfolio/[id] to update an entry (route not yet implemented).",
      },
    },
    { status: 405, headers: { Allow: "GET, POST" } }
  );
}

export async function DELETE(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "Use DELETE /api/professionals/portfolio/[id] (route not yet implemented).",
      },
    },
    { status: 405, headers: { Allow: "GET, POST" } }
  );
}