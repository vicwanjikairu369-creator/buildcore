// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Offerings API (Collection)
//
// GET  /api/professionals/service-offerings         — list offerings
// POST /api/professionals/service-offerings         — create an offering
//
// This route is a THIN ADAPTER. It parses HTTP input, calls the service
// layer (File 195), and maps results to HTTP status codes. No business
// logic, no validation rules, no direct DB access lives here.
//
// AUTHENTICATION:
//   The service derives identity from `supabase.auth.getUser()`. The
//   route's cookie-presence check is a fast-fail optimisation.
//
// GET SUPPORTED QUERIES:
//   ?mine=true                    → owner's full list (all statuses)
//   ?professionalId=<uuid>        → public listings for that professional
//
// GET NOT SUPPORTED (service layer does not implement these):
//   ?category=...                 → ignored; see `warnings` in response
//   ?deliveryMethod=...           → ignored; see `warnings` in response
//   ?q=...                        → ignored; see `warnings` in response
//   ?limit=... / ?offset=...      → ignored; see `warnings` in response
//
// DATABASE STATUS:
//   No `professional_service_offerings` migration exists. All DB paths
//   return HTTP 503 with a controlled error body. No fake data.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  createServiceOffering,
  listMyServiceOfferings,
  listPublicServiceOfferings,
  type ServiceOfferingResult,
  type ServiceOfferingServiceError,
} from "@/features/professionals/service-offering-service";
import type {
  PrivateServiceOffering,
  PublicServiceOffering,
} from "@/features/professionals/service-offering-types";

// =============================================================================
// CONSTANTS
// =============================================================================

const MAX_BODY_BYTES = 64 * 1024;
const MAX_ID_LENGTH = 64;

/**
 * Query params the service layer does NOT yet support. If the client
 * supplies any of them, we return a warning in the response so callers
 * know their filter was ignored — never silently.
 */
const UNSUPPORTED_QUERY_PARAMS = [
  "category",
  "deliveryMethod",
  "delivery_method",
  "q",
  "query",
  "limit",
  "offset",
  "page",
  "pageSize",
  "page_size",
] as const;

const FORBIDDEN_BODY_KEYS = [
  "professionalUserId",
  "professional_user_id",
  "ownerUserId",
  "owner_user_id",
  "userId",
  "user_id",
  "verified",
  "isVerified",
  "is_verified",
  "verificationStatus",
  "verification_status",
  "moderationStatus",
  "moderation_status",
  "createdAt",
  "created_at",
  "statusChangedAt",
  "status_changed_at",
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

interface ApiListBody<T> {
  readonly ok: true;
  readonly data: readonly T[];
  readonly warnings?: readonly string[];
}

interface ApiCreateBody {
  readonly ok: true;
  readonly data: PrivateServiceOffering;
}

type ApiResponse =
  | ApiListBody<PublicServiceOffering>
  | ApiListBody<PrivateServiceOffering>
  | ApiCreateBody
  | ApiErrorBody;

// =============================================================================
// ERROR MAPPING
// =============================================================================

function statusForError(error: ServiceOfferingServiceError): number {
  switch (error.code) {
    case "unauthenticated":
      return 401;
    case "forbidden":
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

function errorResponse(error: ServiceOfferingServiceError): NextResponse<ApiErrorBody> {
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

function findForbiddenKeys(body: unknown): string[] {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return [];
  }
  const provided = Object.keys(body as Record<string, unknown>);
  return provided.filter((k) =>
    (FORBIDDEN_BODY_KEYS as readonly string[]).includes(k)
  );
}

function isValidUuidLike(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= MAX_ID_LENGTH;
}

// =============================================================================
// GET — LIST OFFERINGS
// =============================================================================

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse>> {
  const url = request.nextUrl;
  const mine = url.searchParams.get("mine");
  const professionalId = url.searchParams.get("professionalId");

  // ---- Reject ambiguous or conflicting modes ----
  if (mine === "true" && professionalId !== null) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message:
            "Supply either `mine=true` OR `professionalId=<uuid>`, not both.",
        },
      },
      { status: 400 }
    );
  }

  // ---- Collect warnings for unsupported query params ----
  const warnings: string[] = [];
  for (const key of UNSUPPORTED_QUERY_PARAMS) {
    if (url.searchParams.has(key)) {
      warnings.push(
        `The '${key}' filter is not yet supported by the service layer. It was ignored.`
      );
    }
  }

  // ---- Branch: owner path ----
  if (mine === "true") {
    if (!looksAuthenticated(request)) {
      return errorResponse({
        ok: false,
        code: "unauthenticated",
        message: "You must be logged in to view your own offerings.",
      });
    }

    let result: ServiceOfferingResult<readonly PrivateServiceOffering[]>;
    try {
      result = await listMyServiceOfferings();
    } catch (err) {
      console.error("[service-offerings-api] Unexpected throw (GET mine)", {
        error: err instanceof Error ? err.message : "unknown",
      });
      return errorResponse({
        ok: false,
        code: "database-error",
        message: "An unexpected error occurred. Please try again.",
      });
    }

    if (!result.ok) return errorResponse(result);
    return NextResponse.json<ApiListBody<PrivateServiceOffering>>(
      {
        ok: true,
        data: result.data,
        ...(warnings.length > 0 ? { warnings } : {}),
      },
      { status: 200 }
    );
  }

  // ---- Branch: public-by-professional path ----
  if (professionalId !== null) {
    if (!isValidUuidLike(professionalId)) {
      return NextResponse.json<ApiErrorBody>(
        {
          ok: false,
          error: {
            code: "invalid-data",
            message: "Invalid `professionalId` query parameter.",
          },
        },
        { status: 400 }
      );
    }

    let result: ServiceOfferingResult<readonly PublicServiceOffering[]>;
    try {
      result = await listPublicServiceOfferings(professionalId);
    } catch (err) {
      console.error("[service-offerings-api] Unexpected throw (GET public)", {
        error: err instanceof Error ? err.message : "unknown",
      });
      return errorResponse({
        ok: false,
        code: "database-error",
        message: "An unexpected error occurred. Please try again.",
      });
    }

    if (!result.ok) return errorResponse(result);
    return NextResponse.json<ApiListBody<PublicServiceOffering>>(
      {
        ok: true,
        data: result.data,
        ...(warnings.length > 0 ? { warnings } : {}),
      },
      { status: 200 }
    );
  }

  // ---- No filter supplied ----
  // The service layer does not expose a "list all public offerings" query
  // (by design — it would need pagination + a discovery index). Return a
  // clear message telling the caller what to provide.
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "A filter is required. Supply either `?mine=true` (your own offerings) " +
          "or `?professionalId=<uuid>` (public offerings for a professional).",
      },
    },
    { status: 400 }
  );
}

// =============================================================================
// POST — CREATE OFFERING
// =============================================================================

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse>> {
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to create an offering.",
    });
  }

  // Body size guard
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const size = Number(contentLength);
    if (!Number.isFinite(size) || size > MAX_BODY_BYTES) {
      return NextResponse.json<ApiErrorBody>(
        {
          ok: false,
          error: {
            code: "invalid-data",
            message: `Request body must be at most ${MAX_BODY_BYTES} bytes.`,
          },
        },
        { status: 400 }
      );
    }
  }

  // Parse
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Request body must be valid JSON.",
        },
      },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Request body must be a JSON object.",
        },
      },
      { status: 400 }
    );
  }

  // Forbidden-field blocklist (route-level defence; validation also rejects)
  const forbidden = findForbiddenKeys(body);
  if (forbidden.length > 0) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: `The following fields are server-controlled and cannot be submitted: ${forbidden.join(", ")}.`,
        },
      },
      { status: 400 }
    );
  }

  // Execute (service re-validates + derives user_id from session)
  let result: ServiceOfferingResult<PrivateServiceOffering>;
  try {
    result = await createServiceOffering(body);
  } catch (err) {
    console.error("[service-offerings-api] Unexpected throw (POST)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiCreateBody>(
    { ok: true, data: result.data },
    { status: 201 }
  );
}

// =============================================================================
// OTHER METHODS
// =============================================================================

export async function PUT(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "Use PATCH /api/professionals/service-offerings/[offeringId] to update an offering (route not yet implemented).",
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
          "Use DELETE /api/professionals/service-offerings/[offeringId] to archive an offering (route not yet implemented).",
      },
    },
    { status: 405, headers: { Allow: "GET, POST" } }
  );
}