import { NextResponse, type NextRequest } from "next/server";
import { updateViewingRequest } from "@/features/commerce/service";

export async function PATCH(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Viewing action data is required." } }, { status: 400 });
  }
  const result = await updateViewingRequest(requestId, body);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "invalid-data" ? 400 : result.code === "not-found" ? 404 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
