import { NextResponse, type NextRequest } from "next/server";
import { reconcileMpesaAttempt } from "@/features/payments/service";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const result = await reconcileMpesaAttempt(attemptId);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "provider-error" ? 502 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
