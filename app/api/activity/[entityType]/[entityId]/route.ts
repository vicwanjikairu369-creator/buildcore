import { NextResponse, type NextRequest } from "next/server";
import { listEcosystemActivity } from "@/features/integration/ecosystem";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ entityType: string; entityId: string }> }
) {
  const { entityType, entityId } = await context.params;
  const result = await listEcosystemActivity(entityType, entityId);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "invalid-data" ? 400 : result.code === "forbidden" ? 403 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
