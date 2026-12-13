import { NextResponse, type NextRequest } from "next/server";
import { updateCrmQuotationStatus } from "@/features/crm/service";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ quotationId: string }> }) {
  const { quotationId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || !("action" in body)) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A quotation action is required." } }, { status: 400 });
  }
  const action = (body as { action?: unknown }).action;
  if (action !== "send" && action !== "accept" && action !== "reject") {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Invalid quotation action." } }, { status: 400 });
  }
  const result = await updateCrmQuotationStatus(quotationId, action);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "illegal-transition" ? 409 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
