import { NextResponse } from "next/server";
import { processEcosystemOutbox } from "@/features/integration/ecosystem";

export async function POST() {
  const result = await processEcosystemOutbox(20);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
