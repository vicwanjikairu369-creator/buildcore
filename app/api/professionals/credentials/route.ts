// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential API (Collection)
//
// GET  /api/professionals/credentials        — list caller's own credentials
// POST /api/professionals/credentials        — submit a new credential
//
// This route is a THIN ADAPTER:
//   * Parses HTTP input.
//   * Calls the credential service (File 184).
//   * Maps results to HTTP status codes.
//
// It does NOT contain business logic, validation rules, or DB access.
//
// AUTHENTICATION:
//   The service derives identity from `supabase.auth.getUser()` — never
//   from the request. The route's cookie-presence check is a fast-fail
//   optimisation, not the security boundary.
//
// DATABASE STATUS:
//   No `professional_credentials` migration exists yet. Every non-validation
//   path returns HTTP 503 with a controlled error body. This is HONEST.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  listMyCredentials,
  submitCredential,
  type CredentialServiceResult,
  type CredentialServiceError,
} from "@/features/professionals/credential-service";
import type {
  CredentialPrivate,
  CredentialSubmissionInput,
} from "@/features/professionals/credential-types";

// =============================================================================
// CONSTANTS
// =============================================================================

/** Maximum request body size for POST. 64 KB. */
const MAX_BODY_BYTES = 64 * 1024;

/**
 * Server-controlled fields the client must NEVER supply. If present, the
 * route returns 400 with a clear message — the service would also reject,
 * but the route exists to give the developer an explicit, non-silent error.
 */
const FORBIDDEN_BODY_KEYS = [
  "userId",
  "user_id",
  "ownerUserId",
  "owner_user_id",
  "verificationStatus",
  "verification_status",
  "verifiedAt",
  "verified_at",
  "verifiedBy",
  "verified_by",
  "reviews",
  "reviewerUserId",
  "reviewer_user_id",
  "status",
] as const;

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

interface ApiListBody {
  readonly ok: true;
  readonly data: readonly CredentialPrivate[];
}

interface ApiCreateBody {
  readonly ok: true;
  readonly data: CredentialPrivate;
}

type ApiResponse = ApiListBody | ApiCreateBody | ApiErrorBody;

// =============================================================================
// ERROR MAPPING
// =============================================================================

function statusForError(error: CredentialServiceError): number {
  switch (error.code) {
    case "unauthenticated":
      return 401;
    case "forbidden":
      return 403;
    case "not-found":
      return 404;
    case "invalid-data":
      return 400;
    case "illegal-transition":
      return 409; // conflict — the current state disallows the operation
    case "database-error":
      return 503;
    default: {
      const _exhaustive: never = error.code;
      void _exhaustive;
      return 500;
    }
  }
}

function errorResponse(error: CredentialServiceError): NextResponse<ApiErrorBody> {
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
 * Fast-fail check: is the caller at least attempting to be authenticated?
 * The service re-verifies via supabase.auth.getUser(). We do NOT read any
 * userId from the request — the service is the source of truth.
 */
function looksAuthenticated(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  return cookies.some(
    (c) => c.name.startsWith("sb-") && c.name.includes("-auth-token")
  );
}

/**
 * Reject any body that carries a server-controlled field. Fails LOUDLY so
 * a client cannot smuggle `verificationStatus: "verified"` past a careless
 * service. The service would reject it anyway (Zod preprocessor in File 183),
 * but this route is a second layer of defense.
 */
function findForbiddenKeys(body: unknown): string[] {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return [];
  }
  const provided = Object.keys(body as Record<string, unknown>);
  return provided.filter((k) =>
    (FORBIDDEN_BODY_KEYS as readonly string[]).includes(k)
  );
}

// =============================================================================
// GET — LIST MY CREDENTIALS
// =============================================================================

/**
 * List the authenticated caller's own credentials.
 *
 * Returns `CredentialPrivate[]` — the owner's view, which includes evidence
 * metadata and review history. This is safe because the caller IS the owner.
 * No pagination yet — the credential cap per professional is bounded by
 * practice and the schema will eventually enforce it.
 */
export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse>> {
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to view your credentials.",
    });
  }

  let result: CredentialServiceResult<readonly CredentialPrivate[]>;
  try {
    result = await listMyCredentials();
  } catch (err) {
    console.error("[credential-api] Unexpected service throw (GET)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiListBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// POST — SUBMIT A CREDENTIAL
// =============================================================================

/**
 * Submit a new credential. The credential enters the review pipeline in
 * `unverified` state (the service hardcodes this). The client cannot submit
 * themselves as verified, cannot set reviewer metadata, and cannot attach
 * evidence through this endpoint (evidence is a separate flow — File 185).
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse>> {
  // --- Auth fast-fail ---
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to submit a credential.",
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

  // --- Parse JSON body ---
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
  const forbidden = findForbiddenKeys(body);
  if (forbidden.length > 0) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: `The following fields are server-controlled and cannot be submitted: ${forbidden.join(", ")}.`,
    });
  }

  // --- Execute (the service re-validates with Zod, forces unverified) ---
  let result: CredentialServiceResult<CredentialPrivate>;
  try {
    result = await submitCredential(body);
  } catch (err) {
    console.error("[credential-api] Unexpected service throw (POST)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiCreateBody>({ ok: true, data: result.data }, { status: 201 });
}

// =============================================================================
// OTHER METHODS — explicit 405
// =============================================================================

export async function PUT(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "Use PATCH /api/professionals/credentials/[credentialId] to update a credential (route not yet implemented).",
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
          "Use DELETE /api/professionals/credentials/[credentialId] to withdraw a credential (route not yet implemented).",
      },
    },
    { status: 405, headers: { Allow: "GET, POST" } }
  );
}