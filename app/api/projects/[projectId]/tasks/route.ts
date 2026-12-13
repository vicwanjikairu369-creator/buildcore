import { NextResponse, type NextRequest } from "next/server";
import { createProjectTask, listProjectTasks } from "@/features/projects/service";

export async function GET(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const filters = {
    status: request.nextUrl.searchParams.get("status") ?? undefined,
    priority: request.nextUrl.searchParams.get("priority") ?? undefined,
    phaseId: request.nextUrl.searchParams.get("phaseId") ?? undefined,
    assigneeId: request.nextUrl.searchParams.get("assigneeId") ?? undefined,
  };
  const result = await listProjectTasks(projectId, filters);
  return taskResponse(result);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await createProjectTask(projectId, body);
  return taskResponse(result, 201);
}

function taskResponse(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, successStatus = 200): NextResponse {
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: successStatus });
}
