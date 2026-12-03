// =============================================================================
// BUILDCORE SOLUTIONS — Individual Professional Service Enquiry API
//
// GET    /api/professionals/service-enquiries/[enquiryId]  — retrieve one
// PATCH  /api/professionals/service-enquiries/[enquiryId]  — update or act
// DELETE /api/professionals/service-enquiries/[enquiryId]  — cancel (soft)
//
// THIN ADAPTER: parses HTTP input, delegates to the enquiry service
// (File 205), maps results to HTTP status codes.
//
// PATCH DISAMBIGUATION:
//   The body shape determines which service function is called:
//     * Body contains `action` → `performProfessionalEnquiryAction` (professional
//       open/respond/convert/close) OR `cancelServiceEnquiry` (customer cancel).
//       The service layer enforces who can call what.
//     * Body contains only content fields → `updateServiceEnquiry` (customer
//       edits while status is new/open).
//
// DELETE:
//   Performs a soft cancellation via `cancelServiceEnquiry`. No hard-delete
//   exists — historical enquiries remain resolvable for audit and for
//   potential dispute resolution.
//
// DATABASE STATUS:
//   No `service_enquiries` migration exists. All DB paths return 503 with
//   a controlled error body. No fake data.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  getServiceEnquiry,
  updateServiceEnquiry,
  performProfessionalEnquiryAction,
  cancelServiceEnquiry,
  type ServiceEnquiryResult,
  type ServiceEnquiryServiceError,
} from "@/features/professionals/service-enquiry-service";
import {
  validateUpdateServiceEnquiry,
  validateEnquiryAction,
  validateCustomerCancelEnquiry,
} from "@/features/professionals/service-enquiry-validation";
import type {
  EnquiryCustomerView,
  EnquiryProfessionalView,
  EnquiryStatus,
} from "@/features/professionals/service-enquiry-types";

// =============================================================================
// CONSTANTS
// =============================================================================

const MAX_ID_LENGTH = 64;
const MAX_BODY_BYTES = 64 * 1024;

/**
 * Fields the client must NEVER supply on PATCH or DELETE. Identity,
 * lifecycle, and internal fields are all server-controlled.
 */
const FORBIDDEN_BODY_KEYS = [
  "customerUserId",
  "customer_user_id",
  "professionalUserId",
  "professional_user_id",
  "ownerUserId",
  "owner_user_id",
  "userId",
  "user_id",
  "offeringId",
  "offering_id",
  "status",
  "internalNotes",
  "internal_notes",
  "internalNote",
  "internal_note",
  "openedAt",
  "opened_at",
  "respondedAt",
  "responded_at",
  "closedAt",
  "closed_at",
  "createdAt",
  "created_at",
  "updatedAt",
  "updated_at",
  "enquiryId",
  "enquiry_id",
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

interface ApiEnquiryBody {
  readonly ok: true;
  readonly data: EnquiryCustomerView | EnquiryProfessionalView;
}

interface ApiCancelBody {
  readonly ok: true;
  readonly data: { enquiryId: string; newStatus: EnquiryStatus };
}

type ApiResponse = ApiEnquiryBody | ApiCancelBody | ApiErrorBody;

// =============================================================================
// ERROR MAPPING
// =============================================================================

function statusForError(error: ServiceEnquiryServiceError): number {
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
    case "offering-unavailable":
      return 422;
    case "database-error":
      return 503;
    default: {
      const _exhaustive: never = error.code;
      void _exhaustive;
      return 500;
    }
  }
}

function errorResponse(error: ServiceEnquiryServiceError): NextResponse<ApiErrorBody> {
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

function isValidEnquiryId(id: unknown): id is string {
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
// GET — RETRIEVE ONE ENQUIRY
// =============================================================================

/**
 * Retrieve a single enquiry.
 *
 * Access model (enforced by the service, File 205):
 *   * Customer (owner) → EnquiryCustomerView
 *   * Professional (assignee) → EnquiryProfessionalView
 *   * Anyone else → not-found (existence not leaked)
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { enquiryId } = await context.params;

  if (!isValidEnquiryId(enquiryId)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid enquiry ID in the URL.",
        },
      },
      { status: 400 }
    );
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to view an enquiry.",
    });
  }

  let result: ServiceEnquiryResult<EnquiryCustomerView | EnquiryProfessionalView>;
  try {
    result = await getServiceEnquiry(enquiryId);
  } catch (err) {
    console.error("[service-enquiry-api] Unexpected throw (GET)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }

  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiEnquiryBody>(
    { ok: true, data: result.data },
    { status: 200 }
  );
}

// =============================================================================
// PATCH — UPDATE OR ACTION
// =============================================================================

/**
 * Update the enquiry or perform a lifecycle action.
 *
 * Body shape disambiguates the intent:
 *
 *   1. { action: "open" | "respond" | "convert" | "close", internalNote? }
 *      → performProfessionalEnquiryAction (professional only — enforced by
 *        the service, which checks professional_user_id)
 *
 *   2. { action: "cancel", reason? }
 *      → cancelServiceEnquiry (customer only — enforced by the service,
 *        which checks customer_user_id)
 *
 *   3. { subject?, description?, projectLocation?, preferredContact?,
 *        projectDetails? }
 *      → updateServiceEnquiry (customer only, and only while new/open —
 *        enforced by the service)
 *
 * Any other body shape → 400 with a clear error.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { enquiryId } = await context.params;

  if (!isValidEnquiryId(enquiryId)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid enquiry ID in the URL.",
        },
      },
      { status: 400 }
    );
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to update an enquiry.",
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

  // Forbidden keys (identity, status, timestamps, etc.)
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

  // -------------------------------------------------------------------------
  // Disambiguate the intent from body shape
  // -------------------------------------------------------------------------
  const bodyObj = body as Record<string, unknown>;
  const hasAction = typeof bodyObj.action === "string";

  // ---- Path A: action present (professional action or customer cancel) ----
  if (hasAction) {
    const action = bodyObj.action as string;

    // Customer cancel
    if (action === "cancel") {
      // Attach the enquiryId from the URL — the client does not need to repeat it
      const cancelInput = { ...bodyObj, enquiryId };

      // Forbidden-key check already ran; `enquiryId` is in the blocklist for
      // body, but we're adding it after that check for the service call.
      // The service re-validates via File 204 which includes enquiryId.
      const validation = validateCustomerCancelEnquiry(cancelInput);
      if (!validation.ok) {
        return NextResponse.json<ApiErrorBody>(
          {
            ok: false,
            error: {
              code: "invalid-data",
              message: "Invalid cancel request.",
              issues: validation.issues,
            },
          },
          { status: 400 }
        );
      }

      let result: ServiceEnquiryResult<{ enquiryId: string; newStatus: EnquiryStatus }>;
      try {
        result = await cancelServiceEnquiry(validation.data);
      } catch (err) {
        console.error("[service-enquiry-api] Unexpected throw (PATCH cancel)", {
          error: err instanceof Error ? err.message : "unknown",
        });
        return errorResponse({
          ok: false,
          code: "database-error",
          message: "An unexpected error occurred. Please try again.",
        });
      }
      if (!result.ok) return errorResponse(result);

      return NextResponse.json<ApiCancelBody>(
        { ok: true, data: result.data },
        { status: 200 }
      );
    }

    // Professional actions: open, respond, convert, close
    if (
      action === "open" ||
      action === "respond" ||
      action === "convert" ||
      action === "close"
    ) {
      const actionInput = { ...bodyObj, enquiryId };

      const validation = validateEnquiryAction(actionInput);
      if (!validation.ok) {
        return NextResponse.json<ApiErrorBody>(
          {
            ok: false,
            error: {
              code: "invalid-data",
              message: "Invalid action request.",
              issues: validation.issues,
            },
          },
          { status: 400 }
        );
      }

      let result: ServiceEnquiryResult<EnquiryProfessionalView>;
      try {
        result = await performProfessionalEnquiryAction(validation.data);
      } catch (err) {
        console.error("[service-enquiry-api] Unexpected throw (PATCH action)", {
          error: err instanceof Error ? err.message : "unknown",
        });
        return errorResponse({
          ok: false,
          code: "database-error",
          message: "An unexpected error occurred. Please try again.",
        });
      }
      if (!result.ok) return errorResponse(result);

      return NextResponse.json<ApiEnquiryBody>(
        { ok: true, data: result.data },
        { status: 200 }
      );
    }

    // Unknown action value
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message:
            "Unknown action. Valid values: cancel, open, respond, convert, close.",
        },
      },
      { status: 400 }
    );
  }

  // ---- Path B: no action → customer content update ----
  const validation = validateUpdateServiceEnquiry(body);
  if (!validation.ok) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid update payload.",
          issues: validation.issues,
        },
      },
      { status: 400 }
    );
  }

  let result: ServiceEnquiryResult<EnquiryCustomerView>;
  try {
    result = await updateServiceEnquiry(enquiryId, validation.data);
  } catch (err) {
    console.error("[service-enquiry-api] Unexpected throw (PATCH update)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }
  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiEnquiryBody>(
    { ok: true, data: result.data },
    { status: 200 }
  );
}

// =============================================================================
// DELETE — CANCEL (soft lifecycle transition)
// =============================================================================

/**
 * Cancel an enquiry. Owner-only.
 *
 * IMPORTANT: This is NOT a row deletion. It performs a soft cancellation
 * via `cancelServiceEnquiry` (File 205), which sets `status = "cancelled"`
 * and `closed_at = now`. Historical audit is preserved. This matches the
 * pattern established for portfolio (File 176) and service offerings
 * (File 197).
 *
 * If a future GDPR right-to-erasure workflow is added, it should live in an
 * admin-only route and use a dedicated purge function — not this route.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
): Promise<NextResponse<ApiResponse>> {
  const { enquiryId } = await context.params;

  if (!isValidEnquiryId(enquiryId)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid enquiry ID in the URL.",
        },
      },
      { status: 400 }
    );
  }

  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to cancel an enquiry.",
    });
  }

  // Cancel takes no body — build the input from the URL param only
  const cancelInput = { enquiryId };

  const validation = validateCustomerCancelEnquiry(cancelInput);
  if (!validation.ok) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid cancellation request.",
          issues: validation.issues,
        },
      },
      { status: 400 }
    );
  }

  let result: ServiceEnquiryResult<{ enquiryId: string; newStatus: EnquiryStatus }>;
  try {
    result = await cancelServiceEnquiry(validation.data);
  } catch (err) {
    console.error("[service-enquiry-api] Unexpected throw (DELETE)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }
  if (!result.ok) return errorResponse(result);

  return NextResponse.json<ApiCancelBody>(
    { ok: true, data: result.data },
    { status: 200 }
  );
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
          "Use POST /api/professionals/service-enquiries to create a new enquiry.",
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
        message: "Use PATCH for partial updates or lifecycle actions.",
      },
    },
    { status: 405, headers: { Allow: "GET, PATCH, DELETE" } }
  );
}