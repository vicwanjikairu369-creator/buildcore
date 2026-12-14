import { NextResponse, type NextRequest } from "next/server";
import { listCart, removeCartItem, setCartItem } from "@/features/commerce/service";

export async function GET() {
  const result = await listCart();
  return respond(result);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Cart item data is required." } }, { status: 400 });
  }
  const result = await setCartItem(body);
  return respond(result, 201);
}

export async function DELETE(request: NextRequest) {
  const result = await removeCartItem(request.nextUrl.searchParams.get("productId"));
  return respond(result);
}

function respond(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, status = 200) {
  if (!result.ok) {
    const httpStatus = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "invalid-data" ? 400 : result.code === "not-found" ? 404 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status: httpStatus });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status });
}
