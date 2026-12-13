import { NextResponse, type NextRequest } from "next/server";
import { updateFinancialRefund } from "@/features/payments/service";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ refundId: string }> }) {
  const { refundId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || !("action" in body)) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A refund action is required." } }, { status: 400 });
  }
  const action = (body as { action?: unknown }).action;
  if (!["approve","reject","process","complete","cancel"].includes(String(action))) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Invalid refund action." } }, { status: 400 });
  }
  const result = await updateFinancialRefund(refundId, action as "approve" | "reject" | "process" | "complete" | "cancel");
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "illegal-transition" ? 409 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
