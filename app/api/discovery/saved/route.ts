import { NextResponse, type NextRequest } from "next/server";
import { listSavedListings, saveListing, unsaveListing } from "@/features/discovery/saved-listings";

export async function GET() {
  const result = await listSavedListings();
  return respond(result);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Listing category and ID are required." } }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  const result = await saveListing(value.category, value.listingId);
  return respond(result, 201);
}

export async function DELETE(request: NextRequest) {
  const listingCategory = request.nextUrl.searchParams.get("category");
  const listingId = request.nextUrl.searchParams.get("listingId");
  const result = await unsaveListing(listingCategory, listingId);
  return respond(result);
}

function respond(
  result:
    | { ok: true; data: unknown }
    | { ok: false; code: string; message: string },
  successStatus = 200
): NextResponse {
  if (!result.ok) {
    const status = result.code === "unauthenticated"
      ? 401
      : result.code === "invalid-data"
        ? 400
        : result.code === "not-found"
          ? 404
          : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: successStatus });
}
