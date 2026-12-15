import { NextResponse } from "next/server";
import { getUserAuthorizationContext } from "@/lib/auth/get-user-context";
import { resolveWorkspace } from "@/lib/auth/workspace-resolver";

export async function GET() {
  const context = await getUserAuthorizationContext();
  const resolution = resolveWorkspace(context);

  if (resolution.status === "unauthenticated") {
    return NextResponse.json({ ok: false, code: "unauthenticated" }, { status: 401 });
  }
  if (resolution.status === "missing-profile") {
    return NextResponse.json(
      { ok: false, code: "account_setup_required", data: { destination: "/account/recovery" } },
      { status: 409 }
    );
  }
  if (resolution.status === "restricted") {
    return NextResponse.json(
      { ok: false, code: "account_restricted", data: { destination: resolution.destination } },
      { status: 403 }
    );
  }
  if (resolution.status === "error") {
    console.error("[workspace] resolution failed", { reason: resolution.reason });
    return NextResponse.json(
      { ok: false, code: "workspace_unavailable" },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, data: { destination: resolution.destination } });
}
