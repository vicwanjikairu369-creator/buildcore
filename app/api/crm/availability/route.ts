import { NextResponse, type NextRequest } from "next/server";
import { listCrmAvailability, setCrmAvailability } from "@/features/crm/service";

export async function GET(request: NextRequest) {
  const providerUserId = request.nextUrl.searchParams.get("providerUserId");
  if (!providerUserId) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A provider user ID is required." } }, { status: 400 });
  }
  const result = await listCrmAvailability(providerUserId);
  return response(result);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Availability details are required." } }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  const result = await setCrmAvailability(value.startsAt, value.endsAt, value.timezone);
  return response(result, 201);
}

function response(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, status = 200): NextResponse {
  if (!result.ok) {
    const httpStatus = result.code === "unauthenticated" ? 401 : result.code === "invalid-data" ? 400 : result.code === "forbidden" ? 403 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status: httpStatus });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status });
}
