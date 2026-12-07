import { NextResponse, type NextRequest } from "next/server";
import { respondToProjectInvitation } from "@/features/projects/service";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ invitationId: string }> }) {
  const { invitationId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || !("status" in body)) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "An invitation status is required." } }, { status: 400 });
  }
  const status = (body as { status?: unknown }).status;
  if (status !== "accepted" && status !== "declined" && status !== "cancelled") {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Invalid invitation status." } }, { status: 400 });
  }
  const result = await respondToProjectInvitation(invitationId, status);
  if (!result.ok) {
    const httpStatus = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : result.code === "illegal-transition" ? 409 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status: httpStatus });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
