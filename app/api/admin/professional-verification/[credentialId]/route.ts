import { NextResponse, type NextRequest } from "next/server";
import { reviewAdminCredential } from "@/features/admin/service";

export async function POST(request: NextRequest, context: { params: Promise<{ credentialId: string }> }) {
  const { credentialId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await reviewAdminCredential({ ...(typeof body === "object" && body ? body as Record<string, unknown> : {}), credentialId });
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, message: result.message });
}
