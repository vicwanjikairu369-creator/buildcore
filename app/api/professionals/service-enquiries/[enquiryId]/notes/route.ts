import { type NextRequest, NextResponse } from "next/server";
import {
  addServiceEnquiryNote,
  listServiceEnquiryNotes,
  type ServiceEnquiryServiceError,
} from "@/features/professionals/service-enquiry-service";
import type { ServiceEnquiryNote } from "@/features/professionals/service-enquiry-types";

interface ApiErrorBody {
  readonly ok: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly issues?: readonly { path: string; message: string }[];
  };
}

interface ApiNotesBody {
  readonly ok: true;
  readonly notes: readonly ServiceEnquiryNote[];
}

interface ApiNoteBody {
  readonly ok: true;
  readonly note: ServiceEnquiryNote;
}

function errorResponse(
  error: ServiceEnquiryServiceError
): NextResponse<ApiErrorBody> {
  const status =
    error.code === "unauthenticated" ? 401 :
    error.code === "forbidden" ? 403 :
    error.code === "not-found" ? 404 :
    error.code === "invalid-data" ? 400 :
    503;

  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.issues ? { issues: error.issues } : {}),
      },
    },
    { status }
  );
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
): Promise<NextResponse<ApiNotesBody | ApiErrorBody>> {
  const { enquiryId } = await context.params;
  const result = await listServiceEnquiryNotes(enquiryId);
  if (!result.ok) return errorResponse(result);
  return NextResponse.json<ApiNotesBody>({ ok: true, notes: result.data });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
): Promise<NextResponse<ApiNoteBody | ApiErrorBody>> {
  const { enquiryId } = await context.params;
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > 8192) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: {
          code: "invalid-data",
          message: "The note request is too large.",
        },
      },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: { code: "invalid-data", message: "Request body must be valid JSON." },
      },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json<ApiErrorBody>(
      {
        ok: false,
        error: { code: "invalid-data", message: "Request body must be an object." },
      },
      { status: 400 }
    );
  }

  const result = await addServiceEnquiryNote({
    ...body,
    enquiryId,
  });
  if (!result.ok) return errorResponse(result);
  return NextResponse.json<ApiNoteBody>(
    { ok: true, note: result.data },
    { status: 201 }
  );
}
