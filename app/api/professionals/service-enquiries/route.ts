// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiries API (Collection)
//
// POST /api/professionals/service-enquiries               — create an enquiry
// GET  /api/professionals/service-enquiries?role=customer — my enquiries
// GET  /api/professionals/service-enquiries?role=professional — enquiries
//                                                              received
//
// This route is a THIN ADAPTER. It parses HTTP input, calls the enquiry
// service (File 205), and maps results to HTTP status codes.
//
// AUTHENTICATION:
//   The service derives identity from supabase.auth.getUser(). The route's
//   cookie-presence check is a fast-fail optimisation, not the boundary.
//
// OWNERSHIP:
//   No `customerId` or `professionalId` query param is accepted. Identity
//   is always session-derived. This prevents enumeration of other users'
//   enquiries.
//
// DATABASE STATUS:
//   No `service_enquiries` migration exists. All DB paths return 503 with
//   a controlled error body. No fake data.
// =============================================================================

import { type NextRequest, NextResponse } from "next/server";
import {
  createServiceEnquiry,
  listMyEnquiriesAsCustomer,
  listMyEnquiriesAsProfessional,
  type ServiceEnquiryResult,
  type ServiceEnquiryServiceError,
} from "@/features/professionals/service-enquiry-service";
import { validateEnquiryListQuery } from "@/features/professionals/service-enquiry-validation";
import type {
  EnquiryCustomerView,
  EnquiryProfessionalView,
  EnquiryListResult,
} from "@/features/professionals/service-enquiry-types";

// =============================================================================
// CONSTANTS
// =============================================================================

const MAX_BODY_BYTES = 64 * 1024;

/**
 * Server-controlled fields the client must never supply on POST. The
 * service would reject them via File 204's preprocessor, but the route
 * surface gives a clearer error.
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
  "status",
  "internalNotes",
  "internal_notes",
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

interface ApiCreateBody {
  readonly ok: true;
  readonly data: EnquiryCustomerView;
}

interface ApiListBody<T> {
  readonly ok: true;
  readonly data: EnquiryListResult<T>;
}

type ApiResponse =
  | ApiCreateBody
  | ApiListBody<EnquiryCustomerView>
  | ApiListBody<EnquiryProfessionalView>
  | ApiErrorBody;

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
// POST — CREATE ENQUIRY
// =============================================================================

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse>> {
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to send an enquiry.",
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

  // Parse body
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

  // Forbidden-key blocklist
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

  // Execute
  let result: ServiceEnquiryResult<EnquiryCustomerView>;
  try {
    result = await createServiceEnquiry(body);
  } catch (err) {
    console.error("[service-enquiries-api] Unexpected throw (POST)", {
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
// GET — LIST ENQUIRIES
// =============================================================================

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse>> {
  if (!looksAuthenticated(request)) {
    return errorResponse({
      ok: false,
      code: "unauthenticated",
      message: "You must be logged in to view your enquiries.",
    });
  }

  const url = request.nextUrl;
  const role = url.searchParams.get("role") ?? "customer";

  // Reject invalid role values
  if (role !== "customer" && role !== "professional") {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message:
            "`role` must be either 'customer' (default) or 'professional'.",
        },
      },
      { status: 400 }
    );
  }

  // Build a query object from URL params
  // The service accepts `EnquiryListQuery` — we assemble the same shape.
  const statusesParam = url.searchParams.get("statuses");
  const offeringId = url.searchParams.get("offeringId");
  const createdAfter = url.searchParams.get("createdAfter");
  const createdBefore = url.searchParams.get("createdBefore");
  const cursor = url.searchParams.get("cursor");
  const limitParam = url.searchParams.get("limit");

  const rawQuery = {
    filters: {
      ...(statusesParam
        ? { statuses: statusesParam.split(",").map((s) => s.trim()).filter(Boolean) }
        : {}),
      ...(offeringId ? { offeringId } : {}),
      ...(createdAfter ? { createdAfter } : {}),
      ...(createdBefore ? { createdBefore } : {}),
    },
    pagination: {
      cursor: cursor ?? null,
      limit: limitParam ? Number(limitParam) : undefined,
    },
  };

  // Validate the constructed query via File 204's validator
  const queryValidation = validateEnquiryListQuery(rawQuery);
  if (!queryValidation.ok) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "Invalid query parameters.",
          issues: queryValidation.issues,
        },
      },
      { status: 400 }
    );
  }

  // Branch on role
  if (role === "professional") {
    let result: ServiceEnquiryResult<EnquiryListResult<EnquiryProfessionalView>>;
    try {
      result = await listMyEnquiriesAsProfessional(queryValidation.data);
    } catch (err) {
      console.error("[service-enquiries-api] Unexpected throw (GET professional)", {
        error: err instanceof Error ? err.message : "unknown",
      });
      return errorResponse({
        ok: false,
        code: "database-error",
        message: "An unexpected error occurred. Please try again.",
      });
    }
    if (!result.ok) return errorResponse(result);
    return NextResponse.json<ApiListBody<EnquiryProfessionalView>>(
      { ok: true, data: result.data },
      { status: 200 }
    );
  }

  // Default: customer
  let result: ServiceEnquiryResult<EnquiryListResult<EnquiryCustomerView>>;
  try {
    result = await listMyEnquiriesAsCustomer(queryValidation.data);
  } catch (err) {
    console.error("[service-enquiries-api] Unexpected throw (GET customer)", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return errorResponse({
      ok: false,
      code: "database-error",
      message: "An unexpected error occurred. Please try again.",
    });
  }
  if (!result.ok) return errorResponse(result);
  return NextResponse.json<ApiListBody<EnquiryCustomerView>>(
    { ok: true, data: result.data },
    { status: 200 }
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
          "Use PATCH /api/professionals/service-enquiries/[enquiryId] to update an enquiry (route not yet implemented).",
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
          "Use PATCH /api/professionals/service-enquiries/[enquiryId] with a cancel action (route not yet implemented).",
      },
    },
    { status: 405, headers: { Allow: "GET, POST" } }
  );
}