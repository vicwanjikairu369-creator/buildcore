import { NextResponse, type NextRequest } from "next/server";
import { createProjectTaskDependency, listProjectDependencies, removeProjectTaskDependency } from "@/features/projects/service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const result = await listProjectDependencies(projectId);
  return dependencyResponse(result);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await createProjectTaskDependency(projectId, body);
  return dependencyResponse(result, 201);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const dependencyId = request.nextUrl.searchParams.get("dependencyId");
  if (!dependencyId) return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A dependency ID is required." } }, { status: 400 });
  const result = await removeProjectTaskDependency(projectId, dependencyId);
  return dependencyResponse(result);
}

function dependencyResponse(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, successStatus = 200): NextResponse {
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: successStatus });
}
