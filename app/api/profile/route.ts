import { NextResponse, type NextRequest } from "next/server";
import {
  getOwnProfile,
  updateOwnProfile,
} from "@/lib/profiles/profile-service";
import type {
  UserProfile,
  ProfileErrorCode,
} from "@/lib/profiles/profile-types";

// =============================================================================
// BUILDCORE SOLUTIONS — Profile API
//
// GET  /api/profile  → returns the authenticated user's own profile.
// PATCH /api/profile → updates the authenticated user's own profile.
//
// Design principles:
//   * User identity comes from `auth.getUser()` inside the profile service.
//     This route NEVER reads a user id from the URL, query, or body.
//   * Response contract:
//       { ok: true,  data: T }
//       { ok: false, error: { code, message, fieldErrors? } }
//   * All error responses use safe messages. Database errors are mapped
//     to generic strings — no internal codes or SQL leaked to client.
//   * RLS is the enforcement boundary. The service uses the request's
//     authenticated session — no service-role bypass.
//
// Blocker awareness:
//   * Profile service depends on migrations 0002 + 0003 being applied.
//     If they aren't, PATCH will return 500 with a generic message and
//     GET will return 500 with a generic message (column does not exist).
//   * If role → permission mapping is later added to authorization, this
//     route DOES NOT need updating — it only checks identity, not role.
// =============================================================================

// -----------------------------------------------------------------------------
// Response helpers
// -----------------------------------------------------------------------------

type ApiSuccess<T> = { ok: true; data: T };
type ApiFailure = {
  ok: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
};

function ok<T>(data: T, status = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ ok: true, data }, { status });
}

function fail(
  code: string,
  message: string,
  status: number,
  fieldErrors?: Record<string, string[]>
): NextResponse<ApiFailure> {
  return NextResponse.json(
    { ok: false, error: { code, message, fieldErrors } },
    { status }
  );
}

// -----------------------------------------------------------------------------
// Map service errors to HTTP responses
// -----------------------------------------------------------------------------

function fromServiceResult<T>(
  result: Awaited<ReturnType<typeof getOwnProfile>>,
  transform: (profile: UserProfile) => T
): NextResponse {
  switch (result.status) {
    case "ok":
      return ok(transform(result.profile));

    case "not_found":
      return fail(
        "profile_not_found",
        "Your profile could not be found. Please contact support.",
        404
      );

    case "forbidden":
      return fail(
        "unauthenticated",
        "You must be signed in to access this resource.",
        401
      );

    case "invalid_input":
      return fail(
        "validation_failed",
        "Some fields are invalid.",
        400,
        result.fieldErrors
      );

    case "error":
      // Never leak the raw error. Log-free zone — server logs go through
      // Sentry (future), not console. The message here is intentionally
      // generic; the developer sees the real error via monitoring.
      return fail(
        "internal_error",
        "Something went wrong. Please try again.",
        500
      );
  }
}

// -----------------------------------------------------------------------------
// GET /api/profile
// -----------------------------------------------------------------------------
// Returns the authenticated user's own profile as a `UserProfile`.
// A separate endpoint (e.g. /api/profile/[userId]) would expose
// `PublicUserProfile` for cross-user reads — not in this file.

export async function GET(): Promise<NextResponse> {
  const result = await getOwnProfile();

  return fromServiceResult(result, (profile) => profile);
}

// -----------------------------------------------------------------------------
// PATCH /api/profile
// -----------------------------------------------------------------------------
// Updates the authenticated user's own profile.
//
// Body must be JSON. Invalid JSON → 400.
// Unknown fields → rejected by `ProfileUpdateSchema.strict()` → 400.
// Privileged fields (role, is_admin, etc.) → rejected by `.strict()`.
//
// Ownership: the user id comes from `auth.getUser()` inside
// `updateOwnProfile()`. This route never passes a caller-supplied id.

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  // ---- 1. Parse JSON safely ----
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(
      "invalid_json",
      "Request body must be valid JSON.",
      400
    );
  }

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return fail(
      "invalid_body",
      "Request body must be a JSON object.",
      400
    );
  }

  // ---- 2. Call the service (it re-validates via Zod + enforces ownership) ----
  const result = await updateOwnProfile(body);

  return fromServiceResult(result, (profile) => profile);
}