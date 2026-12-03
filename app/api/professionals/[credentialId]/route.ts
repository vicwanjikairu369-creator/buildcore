// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential API (Individual Record)
//
// GET    /api/professionals/credentials/[credentialId]  — retrieve one
// PATCH  /api/professionals/credentials/[credentialId]  — update (owner)
// DELETE /api/professionals/credentials/[credentialId]  — withdraw (owner)
//
// This route is a THIN ADAPTER:
//   * Parses HTTP input.
//   * Calls the credential service (File 184).
//   * Maps service results to HTTP responses.
//
// It does NOT contain business logic, validation rules, or DB access.
//
// AUTHENTICATION:
//   The service derives identity from supabase.auth.getUser(). The route's
//   cookie-presence check is a fast-fail optimisation, not the boundary.
//
// REVIEWER ACCESS (IMPORTANT):
//   `getCredential` in File 184 does NOT accept a ReviewerGuard parameter.
//   As a result, an authorised reviewer viewing a pending credential will
//   receive `not-found` (honest non-disclosure). Reviewer access to pending
//   credentials is provided through the admin review queue endpoint, which
//   is NOT this route. Adding reviewer access here requires modifying the
//   service — out of scope for this file. Reported as a blocker.
//
// DATABASE STATUS:
//   No `professional_credentials` migration exists yet. All non-validation
//   paths return HTTP 503 with a controlled error body.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  getCredential,
  updateCredential,
  withdrawCredential,
  type CredentialServiceResult,
  type CredentialServiceError,
} from "@/features/professionals/credential-service";
import type {
  CredentialPrivate,
  CredentialPublic,
} from "@/features/professionals/credential-types";

// =============================================================================
// CONSTANTS
// =============================================================================

/** Supabase UUIDs are 36 chars. Bound path param to prevent abuse. */
const MAX_ID_LENGTH = 64;

/** Maximum request body size for PATCH. 64 KB. */
const MAX_BODY_BYTES = 64 * 1024;

/**
 * Server-controlled fields that clients must NEVER supply in PATCH.
 * Route-level blocklist — the service ALSO rejects them, but this gives
 * developers an explicit error rather than silent stripping.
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
  "credentialId",
  "credential_id",
  "id",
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

interface ApiCredentialBody {
  readonly ok: true;
  readonly data: CredentialPrivate | CredentialPublic;
}

interface ApiWithdrawBody {
  readonly ok: true;
  readonly data: { withdrawnId: string };
}

type ApiResponse = ApiCredentialBody | ApiWithdrawBody | ApiErrorBody;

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
      return 409;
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

function looksAuthenticated(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  return cookies.some(
    (c) => c.name.startsWith("sb-") && c.name.includes("-auth-token")
  );
}

function isValidCredentialId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= MAX_ID_LENGTH;
}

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
// GET — RETRIEVE ONE CREDENTIAL
// =============================================================================

/**
 * Retrieve a single credential.
 *
 * Access model (enforced by the service):
 *   * Owner → CredentialPrivate (evidence metadata + review history).
 *   * Any other caller → CredentialPublic IF the credential is verified or
 *     expired. Pending/rejected credentials return `not-found` (no existence
 *     leak).
 *
 * Reviewers (without owner status) currently cannot access pending
 * credentials through this endpoint — see header comment. Their path is the
 * admin review queue.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ credentialId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { credentialId } = await context.params;

  if (!isValidCredentialId(credentialId)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Invalid credential ID in the URL.",
    });
  }

  // Fast-fail: even public reads require an authenticated session to
  // prevent anonymous enumeration of verified credentials by ID.
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to view a credential.",
    });
  }

  let result: CredentialServiceResult<CredentialPrivate | CredentialPublic>;
  try {
    result = await getCredential(credentialId);
  } catch (err) {
    console.error("[credential-item-api] Unexpected service throw (GET)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiCredentialBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// PATCH — UPDATE ONE CREDENTIAL
// =============================================================================

/**
 * Update a credential. Owner-only.
 *
 * State gate (enforced by the service):
 *   * `unverified` or `rejected` → allowed.
 *   * `under_review` or `verified` → rejected with `illegal-transition`.
 *   * `expired` → currently rejected (an expired credential must be
 *     re-submitted, not edited in place — this matches File 184's policy).
 *
 * Updating resets `verification_status` to `"unverified"` in the service,
 * so a previously verified credential does NOT silently stay verified after
 * an edit. This matches the "no silent preservation of verified state"
 * requirement.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ credentialId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { credentialId } = await context.params;

  if (!isValidCredentialId(credentialId)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Invalid credential ID in the URL.",
    });
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to update a credential.",
    });
  }

  // Body size guard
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

  // Parse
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

  // Reject server-controlled fields
  const forbidden = findForbiddenKeys(body);
  if (forbidden.length > 0) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: `The following fields are server-controlled and cannot be updated: ${forbidden.join(", ")}.`,
    });
  }

  // Execute (service re-validates with Zod and enforces state gate)
  let result: CredentialServiceResult<CredentialPrivate>;
  try {
    result = await updateCredential(credentialId, body);
  } catch (err) {
    console.error("[credential-item-api] Unexpected service throw (PATCH)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiCredentialBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// DELETE — WITHDRAW ONE CREDENTIAL
// =============================================================================

/**
 * Withdraw a credential. Owner-only.
 *
 * Policy (see File 184):
 *   * `withdrawCredential` does NOT hard-delete. It marks the credential
 *     `rejected` and preserves the audit trail. Evidence rows remain
 *     attached — the audit is valuable and the storage refs are preserved
 *     by the same "detach-not-delete" policy in File 185.
 *   * The owner cannot delete evidence directly through this endpoint
 *     (evidence management is File 185's surface).
 *
 * If the underlying architecture ever changes to hard-deletion, the
 * cascade (evidence + reviews) is handled by FK ON DELETE CASCADE — the
 * service does not need to be modified for that.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ credentialId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { credentialId } = await context.params;

  if (!isValidCredentialId(credentialId)) {
    return errorResponse({
      ok: false,
      code: "invalid-data",
      message: "Invalid credential ID in the URL.",
    });
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to withdraw a credential.",
    });
  }

  let result: CredentialServiceResult<{ withdrawnId: string }>;
  try {
    result = await withdrawCredential(credentialId);
  } catch (err) {
    console.error("[credential-item-api] Unexpected service throw (DELETE)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiWithdrawBody>({ ok: true, data: result.data }, { status: 200 });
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
          "Use POST /api/professionals/credentials to submit a new credential.",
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