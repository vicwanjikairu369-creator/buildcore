import { NextResponse, type NextRequest } from "next/server";
import { reviseCrmQuotation, requestCrmQuotationRevision } from "@/features/crm/service";

export async function POST(request: NextRequest, { params }: { params: Promise<{ quotationId: string }> }) {
  const { quotationId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await reviseCrmQuotation(quotationId, body);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "illegal-transition" ? 409 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: 201 });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ quotationId: string }> }) {
  const { quotationId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await requestCrmQuotationRevision(quotationId, body);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "illegal-transition" ? 409 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
