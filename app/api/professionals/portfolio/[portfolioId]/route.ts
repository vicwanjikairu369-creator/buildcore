// =============================================================================
// BUILDCORE SOLUTIONS — Individual Professional Portfolio API
//
// GET    /api/professionals/portfolio/[portfolioId]  — retrieve one entry
// PATCH  /api/professionals/portfolio/[portfolioId]  — update (owner only)
// DELETE /api/professionals/portfolio/[portfolioId]  — delete (owner only)
//
// This route is a THIN ADAPTER:
//   * Parses HTTP input.
//   * Calls existing portfolio service functions.
//   * Maps service results to HTTP responses.
//
// It does NOT contain business logic, validation rules, or DB access.
//
// AUTHENTICATION:
//   The service derives the caller's identity from supabase.auth.getUser().
//   The route never accepts userId from the body or query.
//
// DATABASE STATUS:
//   The professional_portfolios migration does not yet exist. Until it is
//   applied, every call returns HTTP 503 with a controlled error body.
//   This is HONEST — no fabricated entries are returned.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  getPortfolioEntry,
  updatePortfolioEntry,
  deletePortfolioEntry,
  type PortfolioServiceResult,
  type PortfolioServiceError,
} from "@/features/professionals/portfolio-service";
import type { PortfolioEntry } from "@/features/professionals/portfolio-types";

// =============================================================================
// CONSTANTS
// =============================================================================

/**
 * Maximum length for the portfolioId path segment. Supabase UUIDs are 36
 * chars; anything longer is malformed and can be rejected before hitting
 * the service.
 */
const MAX_ID_LENGTH = 64;

/** Maximum request body size for PATCH. 64 KB. */
const MAX_BODY_BYTES = 64 * 1024;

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

interface ApiEntryBody {
  readonly ok: true;
  readonly data: PortfolioEntry;
}

interface ApiDeleteBody {
  readonly ok: true;
  readonly data: { deletedId: string };
}

type ApiResponse = ApiEntryBody | ApiDeleteBody | ApiErrorBody;

// =============================================================================
// ERROR MAPPING
// =============================================================================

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
      return 503;
    default: {
      const _exhaustive: never = error.code;
      void _exhaustive;
      return 500;
    }
  }
}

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
// HELPERS
// =============================================================================

/**
 * Fast-fail: is the caller at least attempting to be authenticated?
 * The service re-verifies via supabase.auth.getUser().
 */
function looksAuthenticated(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  return cookies.some(
    (c) => c.name.startsWith("sb-") && c.name.includes("-auth-token")
  );
}

/**
 * Validates the path parameter. Deliberately permissive — Supabase IDs are
 * UUIDs, but this route only enforces "reasonable string", letting the
 * service return the honest `not-found` when the ID is well-formed but
 * doesn't exist.
 */
function isValidPortfolioId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= MAX_ID_LENGTH;
}

// =============================================================================
// GET — RETRIEVE ONE ENTRY
// =============================================================================

/**
 * Retrieve a single portfolio entry.
 *
 * Visibility: RLS on `professional_portfolios` decides what the caller can
 * see. Public entries are readable; private/restricted entries only resolve
 * for the owner. Non-owners of a private entry receive 404 (not 403), to
 * avoid leaking the existence of private records.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ portfolioId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { portfolioId } = await context.params;

  if (!isValidPortfolioId(portfolioId)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Invalid portfolio ID in the URL.",
    });
  }

  let result: PortfolioServiceResult<PortfolioEntry>;
  try {
    result = await getPortfolioEntry(portfolioId);
  } catch (err) {
    console.error("[portfolio-item-api] Unexpected service throw (GET)", {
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

  return NextResponse.json<ApiEntryBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// PATCH — UPDATE ONE ENTRY
// =============================================================================

/**
 * Update a portfolio entry.
 *
 * Ownership is enforced by the service: it derives the current user from
 * the session and applies `.eq("user_id", userId)` on the update, plus RLS
 * rejects non-owners at the database level. Clients cannot claim ownership.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ portfolioId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { portfolioId } = await context.params;

  if (!isValidPortfolioId(portfolioId)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Invalid portfolio ID in the URL.",
    });
  }

  // --- Auth fast-fail (cheap; service re-verifies) ---
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to update a portfolio entry.",
    });
  }

  // --- Body size guard ---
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

  // --- Parse body ---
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

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Request body must be a JSON object.",
    });
  }

  // --- Reject server-controlled fields ---
  const forbiddenKeys = [
    "userId",
    "user_id",
    "verificationStatus",
    "verification_status",
    "verifiedAt",
    "verified_at",
    "verifiedBy",
    "verified_by",
    "createdAt",
    "created_at",
    "buildCoreProjectId",
    "build_core_project_id",
  ];
  const supplied = Object.keys(body as Record<string, unknown>).filter((k) =>
    forbiddenKeys.includes(k)
  );
  if (supplied.length > 0) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: `The following fields are server-controlled and cannot be updated: ${supplied.join(", ")}.`,
    });
  }

  // --- Execute ---
  let result: PortfolioServiceResult<PortfolioEntry>;
  try {
    result = await updatePortfolioEntry(portfolioId, body);
  } catch (err) {
    console.error("[portfolio-item-api] Unexpected service throw (PATCH)", {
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

  return NextResponse.json<ApiEntryBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// DELETE — REMOVE ONE ENTRY
// =============================================================================

/**
 * Delete a portfolio entry.
 *
 * The service deletes the row (and cascades portfolio_media via FK). It
 * does NOT touch Cloudinary — asset lifecycle is a separate concern and
 * this route must never assume exclusive ownership of a shared asset.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ portfolioId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { portfolioId } = await context.params;

  if (!isValidPortfolioId(portfolioId)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Invalid portfolio ID in the URL.",
    });
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to delete a portfolio entry.",
    });
  }

  let result: PortfolioServiceResult<{ deletedId: string }>;
  try {
    result = await deletePortfolioEntry(portfolioId);
  } catch (err) {
    console.error("[portfolio-item-api] Unexpected service throw (DELETE)", {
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

  // 200 with body rather than 204 — clients benefit from explicit confirmation
  // of which record was removed.
  return NextResponse.json<ApiDeleteBody>(
    { ok: true, data: result.data },
    { status: 200 }
  );
}

// =============================================================================
// OTHER METHODS — explicit 405
// =============================================================================

export async function POST(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "Use POST /api/professionals/portfolio to create a new entry.",
      },
    },
    { status: 405, headers: { Allow: "GET, PATCH, DELETE" } }
  );
}

export async function PUT(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message: "Use PATCH for partial updates.",
      },
    },
    { status: 405, headers: { Allow: "GET, PATCH, DELETE" } }
  );
}