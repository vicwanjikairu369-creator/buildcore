import { NextResponse, type NextRequest } from "next/server";
import { createProjectDocument, listProjectDocuments } from "@/features/projects/service";

export async function GET(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const result = await listProjectDocuments(projectId, {
    category: request.nextUrl.searchParams.get("category") ?? undefined,
    folder: request.nextUrl.searchParams.get("folder") ?? undefined,
    search: request.nextUrl.searchParams.get("search") ?? undefined,
    sort: (request.nextUrl.searchParams.get("sort") as "newest" | "oldest" | "title") ?? "newest",
  }, Number(request.nextUrl.searchParams.get("limit") ?? "50"), Number(request.nextUrl.searchParams.get("offset") ?? "0"));
  return response(result);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A valid multipart upload is required." } }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A file is required." } }, { status: 400 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const category = String(form.get("category") ?? "other");
  if (!["plan", "drawing", "contract", "report", "permit", "photo", "other"].includes(category)) {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "Invalid document category." } }, { status: 400 });
  }
  const result = await createProjectDocument(projectId, {
    title: String(form.get("title") ?? ""),
    description: String(form.get("description") ?? "") || undefined,
    category: category as "plan" | "drawing" | "contract" | "report" | "permit" | "photo" | "other",
    folder: String(form.get("folder") ?? "") || undefined,
    filename: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    bytes,
  });
  return response(result, 201);
}

function response(result: { ok: true; data: unknown } | { ok: false; code: string; message: string; issues?: readonly { path: string; message: string }[] }, status = 200): NextResponse {
  if (!result.ok) {
    const httpStatus = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message, issues: result.issues } }, { status: httpStatus });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status });
}
