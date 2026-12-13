import { NextResponse, type NextRequest } from "next/server";
import { createProjectMilestone, listProjectMilestones } from "@/features/projects/service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const result = await listProjectMilestones(projectId);
  return milestoneResponse(result);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await createProjectMilestone(projectId, body);
  return milestoneResponse(result, 201);
}

function milestoneResponse(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, successStatus = 200): NextResponse {
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: successStatus });
}
