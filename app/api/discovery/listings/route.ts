import { NextResponse, type NextRequest } from "next/server";
import {
  createMarketplaceCourse,
  createMarketplaceProperty,
  createMarketplaceSupplierProduct,
} from "@/features/discovery/marketplace-listing-service";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Listing data is required." } }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  const type = value.type;
  const payload = value.listing;
  if (type !== "property" && type !== "course" && type !== "supplier-product") {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Invalid listing type." } }, { status: 400 });
  }
  const result = type === "property"
    ? await createMarketplaceProperty(payload)
    : type === "course"
      ? await createMarketplaceCourse(payload)
      : await createMarketplaceSupplierProduct(payload);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "invalid-data" ? 400 : result.code === "not-found" ? 404 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: 201 });
}
