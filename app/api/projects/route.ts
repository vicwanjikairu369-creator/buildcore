import { NextResponse, type NextRequest } from "next/server";
import { createProject, listMyProjects } from "@/features/projects/service";

export async function GET() {
  const result = await listMyProjects();
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status: statusFor(result.code) });
  }
  return NextResponse.json({ ok: true, data: result.data });
}

export async function POST(request: NextRequest) {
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

  const result = await createProject(body);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status: statusFor(result.code) });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: 201 });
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
