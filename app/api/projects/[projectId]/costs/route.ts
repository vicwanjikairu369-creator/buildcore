import { NextResponse, type NextRequest } from "next/server";
import { listProjectCostPosition } from "@/features/projects/service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const result = await listProjectCostPosition(projectId);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
