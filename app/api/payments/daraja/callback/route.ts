import { NextResponse, type NextRequest } from "next/server";
import { processMpesaCallback } from "@/features/payments/service";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid callback." }, { status: 400 });
  }
  const result = await processMpesaCallback(body);
  if (!result.ok) {
    if (result.reason === "unmatched") return NextResponse.json({ ok: false, message: "Callback could not be matched." }, { status: 404 });
    if (result.reason === "config-error") return NextResponse.json({ ok: false, message: "Callback processing unavailable." }, { status: 503 });
    return NextResponse.json({ ok: false, message: "Invalid callback." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, duplicate: result.duplicate });
}
