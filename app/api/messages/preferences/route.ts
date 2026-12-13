import { NextResponse, type NextRequest } from "next/server";
import { getNotificationPreferences, updateNotificationPreferences } from "@/features/communication/messaging-service";

export async function GET() {
  const result = await getNotificationPreferences();
  return response(result);
}

export async function PATCH(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await updateNotificationPreferences(body);
  return response(result);
}

function response(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }): NextResponse {
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
