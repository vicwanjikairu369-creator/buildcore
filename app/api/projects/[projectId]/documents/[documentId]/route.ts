import { NextResponse, type NextRequest } from "next/server";
import { addProjectDocumentVersion, createProjectDocumentSignedDownload, listProjectDocumentVersions } from "@/features/projects/service";

export async function GET(request: NextRequest, { params }: { params: Promise<{ projectId: string; documentId: string }> }) {
  const { projectId, documentId } = await params;
  const mode = request.nextUrl.searchParams.get("download");
  if (mode === "true") {
    const result = await createProjectDocumentSignedDownload(projectId, documentId, request.nextUrl.searchParams.get("versionId") ?? undefined);
    return response(result);
  }
  const result = await listProjectDocumentVersions(projectId, documentId);
  return response(result);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string; documentId: string }> }) {
  const { projectId, documentId } = await params;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A valid multipart upload is required." } }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A file is required." } }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await addProjectDocumentVersion(projectId, documentId, {
    title: String(form.get("title") ?? "Document version"),
    description: String(form.get("description") ?? "") || undefined,
    category: "other",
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
