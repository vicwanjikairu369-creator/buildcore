import { NextResponse, type NextRequest } from "next/server";
import { listProjectMembers, updateProjectMember, removeProjectMember } from "@/features/projects/service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const result = await listProjectMembers(projectId);
  return response(result);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const memberId = request.nextUrl.searchParams.get("memberId") ?? "";
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const result = await updateProjectMember(projectId, memberId, body.data);
  return response(result);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const memberId = request.nextUrl.searchParams.get("memberId") ?? "";
  const result = await removeProjectMember(projectId, memberId);
  return response(result);
}

async function readJson(request: NextRequest): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false, response: NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 }) };
  }
}

function response(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }): NextResponse {
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "illegal-transition" ? 409 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
