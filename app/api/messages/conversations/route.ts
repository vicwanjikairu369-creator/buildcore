import { NextResponse, type NextRequest } from "next/server";
import { createMessagingConversation, listMessagingConversations } from "@/features/communication/messaging-service";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("search") ?? "";
  const limit = Number(request.nextUrl.searchParams.get("limit") ?? "30");
  const offset = Number(request.nextUrl.searchParams.get("offset") ?? "0");
  const result = await listMessagingConversations(search, limit, offset);
  return response(result);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await createMessagingConversation(body);
  return response(result, 201);
}

function response(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, status = 200): NextResponse {
  if (!result.ok) {
    const httpStatus = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status: httpStatus });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status });
}
