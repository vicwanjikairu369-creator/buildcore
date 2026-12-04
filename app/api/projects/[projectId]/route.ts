import { NextResponse, type NextRequest } from "next/server";
import { getProject, listProjectActivity, listProjectMembers, updateProject } from "@/features/projects/service";

export async function GET(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await getProject(projectId);
  if (!project.ok) return errorResponse(project.code, project.message, project.issues, statusFor(project.code));

  const include = request.nextUrl.searchParams.get("include");
  if (include === "workspace") {
    const [members, activity] = await Promise.all([
      listProjectMembers(projectId),
      listProjectActivity(projectId),
    ]);
    if (!members.ok) return errorResponse(members.code, members.message, members.issues, statusFor(members.code));
    if (!activity.ok) return errorResponse(activity.code, activity.message, activity.issues, statusFor(activity.code));
    return NextResponse.json({ ok: true, data: { project: project.data, members: members.data, activity: activity.data } });
  }

  return NextResponse.json({ ok: true, data: project.data });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > 64 * 1024) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body is too large." } }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }

  const result = await updateProject(projectId, body);
  if (!result.ok) return errorResponse(result.code, result.message, result.issues, statusFor(result.code));
  return NextResponse.json({ ok: true, data: result.data });
}

function errorResponse(code: string, message: string, issues: readonly { path: string; message: string }[] | undefined, status: number) {
  return NextResponse.json({ ok: false, error: { code, message, issues } }, { status });
}

function statusFor(code: string): number {
  switch (code) {
    case "unauthenticated": return 401;
    case "forbidden": return 403;
    case "not-found": return 404;
    case "invalid-data": return 400;
    case "illegal-transition": return 409;
    default: return 503;
  }
}
