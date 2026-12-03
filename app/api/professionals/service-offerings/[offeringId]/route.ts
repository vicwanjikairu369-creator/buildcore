// =============================================================================
// BUILDCORE SOLUTIONS — Individual Professional Service Offering API
//
// GET    /api/professionals/service-offerings/[offeringId]  — retrieve one
// PATCH  /api/professionals/service-offerings/[offeringId]  — update (owner)
// DELETE /api/professionals/service-offerings/[offeringId]  — archive (owner)
//
// This route is a THIN ADAPTER. It parses HTTP input, calls the service
// layer (File 195), and maps results to HTTP status codes.
//
// REMOVAL SEMANTICS:
//   DELETE performs a SOFT DELETE (archive). The offering is not
//   hard-deleted — historical enquiries, quotes, and audit records must
//   remain resolvable. Archiving sets publication_status = "archived",
//   which hides the offering from public listings but preserves it for the
//   owner. This matches File 195's `archiveServiceOffering()`.
//
// AUTHENTICATION:
//   The service derives identity from supabase.auth.getUser().
//
// DATABASE STATUS:
//   No `professional_service_offerings` migration exists. All DB paths
//   return HTTP 503 with a controlled error body. No fake data.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  getServiceOffering,
  updateServiceOffering,
  archiveServiceOffering,
  type ServiceOfferingResult,
  type ServiceOfferingServiceError,
} from "@/features/professionals/service-offering-service";
import type {
  PublicServiceOffering,
  PrivateServiceOffering,
} from "@/features/professionals/service-offering-types";

// =============================================================================
// CONSTANTS
// =============================================================================

const MAX_ID_LENGTH = 64;
const MAX_BODY_BYTES = 64 * 1024;

/**
 * Server-controlled fields the client must never supply on PATCH. This is
 * the same blocklist as File 196 plus the record ID fields — a caller must
 * not attempt to reassign the offering's identity.
 */
const FORBIDDEN_BODY_KEYS = [
  "id",
  "offeringId",
  "offering_id",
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
  "publishedAt",
  "published_at",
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

interface ApiOfferingBody {
  readonly ok: true;
  readonly data: PrivateServiceOffering | PublicServiceOffering;
}

interface ApiArchiveBody {
  readonly ok: true;
  readonly data: { archivedId: string };
}

type ApiResponse = ApiOfferingBody | ApiArchiveBody | ApiErrorBody;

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

function isValidOfferingId(id: unknown): id is string {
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
// GET — RETRIEVE ONE OFFERING
// =============================================================================

/**
 * Retrieve a single offering.
 *
 * Access model (enforced by the service layer):
 *   * Owner   → PrivateServiceOffering (all fields, all statuses)
 *   * Non-owner → PublicServiceOffering IF published, else 404
 *                 (existence of drafts/archives is not leaked)
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ offeringId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { offeringId } = await context.params;

  if (!isValidOfferingId(offeringId)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid offering ID in the URL.",
        },
      },
      { status: 400 }
    );
  }

  // Public offerings are viewable by anyone; the service decides. We do
  // NOT fast-fail on auth here — an anonymous user can view a published
  // offering. The service returns only PublicServiceOffering in that case.
  let result: ServiceOfferingResult<PrivateServiceOffering | PublicServiceOffering>;
  try {
    result = await getServiceOffering(offeringId);
  } catch (err) {
    console.error("[service-offering-api] Unexpected throw (GET)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiOfferingBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// PATCH — UPDATE ONE OFFERING
// =============================================================================

/**
 * Update a service offering. Owner-only.
 *
 * Ownership is enforced in the service layer via `.eq("user_id", userId)`
 * where `userId` comes from the verified session. Clients cannot spoof it.
 *
 * Publication transitions are handled by the service layer (File 195):
 *   * draft → published: sets published_at on first publish
 *   * published → draft/archived: preserves published_at as historical
 *   * archived → published: sets published_at to now (republish event)
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ offeringId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { offeringId } = await context.params;

  if (!isValidOfferingId(offeringId)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid offering ID in the URL.",
        },
      },
      { status: 400 }
    );
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to update an offering.",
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

  // Forbidden-field blocklist
  const forbidden = findForbiddenKeys(body);
  if (forbidden.length > 0) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: `The following fields are server-controlled and cannot be updated: ${forbidden.join(", ")}.`,
        },
      },
      { status: 400 }
    );
  }

  // Execute (service re-validates with Zod and enforces ownership)
  let result: ServiceOfferingResult<PrivateServiceOffering>;
  try {
    result = await updateServiceOffering(offeringId, body);
  } catch (err) {
    console.error("[service-offering-api] Unexpected throw (PATCH)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiOfferingBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// DELETE — ARCHIVE ONE OFFERING (soft delete)
// =============================================================================

/**
 * Archive a service offering. Owner-only.
 *
 * SOFT DELETE only — no hard deletion is performed. Historical enquiries,
 * quotations, and audit records must remain resolvable. Archiving sets
 * `publication_status = "archived"`, which hides the offering from public
 * listings and discovery but preserves the row for the owner and for any
 * historical records.
 *
 * If a future GDPR right-to-erasure workflow is added, it should live in
 * an admin-only route and use a dedicated purge function — not this route.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ offeringId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { offeringId } = await context.params;

  if (!isValidOfferingId(offeringId)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid offering ID in the URL.",
        },
      },
      { status: 400 }
    );
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to archive an offering.",
    });
  }

  let result: ServiceOfferingResult<{ archivedId: string }>;
  try {
    result = await archiveServiceOffering(offeringId);
  } catch (err) {
    console.error("[service-offering-api] Unexpected throw (DELETE)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiArchiveBody>({ ok: true, data: result.data }, { status: 200 });
}

// =============================================================================
// OTHER METHODS
// =============================================================================

export async function POST(): Promise<NextResponse<ApiErrorBody>> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message:
          "Use POST /api/professionals/service-offerings to create a new offering.",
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