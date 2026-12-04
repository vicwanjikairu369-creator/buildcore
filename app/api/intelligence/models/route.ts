import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { discoverGroqModels } from "@/features/intelligence/providers/groq-provider";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Sign in to run model diagnostics." } },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await discoverGroqModels();
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: { code: result.code } },
      { status: result.code === "authentication-failed" ? 401 : 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      data: {
        configuredModelAccessible: result.configuredModelAccessible,
        llamaModelIds: result.llamaModelIds,
        modelCount: result.modelIds.length,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
