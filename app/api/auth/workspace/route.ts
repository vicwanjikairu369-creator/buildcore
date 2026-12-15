import { NextResponse } from "next/server";
import { getUserAuthorizationContext } from "@/lib/auth/get-user-context";
import { roleWorkspacePath } from "@/lib/auth/redirects";

export async function GET() {
  const context = await getUserAuthorizationContext();
  if (context.status !== "authenticated") {
    return NextResponse.json(
      { ok: false, code: context.status },
      { status: context.status === "unauthenticated" ? 401 : 403 }
    );
  }

  const destination = roleWorkspacePath(context.roles);
  if (!destination) {
    return NextResponse.json(
      { ok: true, data: { destination: "/onboarding/customer" } }
    );
  }
  return NextResponse.json({ ok: true, data: { destination } });
}
