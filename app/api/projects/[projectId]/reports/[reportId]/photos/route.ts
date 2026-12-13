import { NextResponse, type NextRequest } from "next/server";
import { uploadProjectReportPhoto } from "@/features/projects/service";

export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string; reportId: string }> }) {
  const { projectId, reportId } = await params;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A valid multipart upload is required." } }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A photograph is required." } }, { status: 400 });
  const result = await uploadProjectReportPhoto(projectId, reportId, {
    filename: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    caption: String(form.get("caption") ?? "") || undefined,
    description: String(form.get("description") ?? "") || undefined,
    bytes: new Uint8Array(await file.arrayBuffer()),
  });
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: 201 });
}
