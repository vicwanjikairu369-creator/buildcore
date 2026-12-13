import { NextResponse } from "next/server";
import { listCrmAnalytics } from "@/features/crm/service";

export async function GET() {
  const result = await listCrmAnalytics();
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
