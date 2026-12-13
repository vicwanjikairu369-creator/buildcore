import { NextResponse, type NextRequest } from "next/server";
import { createMessagingAttachmentSignedDownload, uploadMessagingAttachment } from "@/features/communication/messaging-service";

export async function POST(request: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const messageId = request.nextUrl.searchParams.get("messageId");
  if (!messageId) return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A message ID is required." } }, { status: 400 });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A valid multipart upload is required." } }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "A file is required." } }, { status: 400 });
  const result = await uploadMessagingAttachment(conversationId, messageId, {
    filename: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    bytes: new Uint8Array(await file.arrayBuffer()),
  });
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data }, { status: 201 });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const attachmentId = request.nextUrl.searchParams.get("attachmentId");
  if (!attachmentId) return NextResponse.json({ ok: false, error: { code: "invalid-data", message: "An attachment ID is required." } }, { status: 400 });
  const result = await createMessagingAttachmentSignedDownload(conversationId, attachmentId);
  if (!result.ok) {
    const status = result.code === "unauthenticated" ? 401 : result.code === "forbidden" ? 403 : result.code === "not-found" ? 404 : result.code === "invalid-data" ? 400 : 503;
    return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status });
  }
  return NextResponse.json({ ok: true, data: result.data });
}
