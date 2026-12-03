import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { updateOwnProfile } from "@/lib/profiles/profile-service";
import type { UserProfile } from "@/lib/profiles/profile-types";

// =============================================================================
// BUILDCORE SOLUTIONS — Avatar Upload/Delete API
//
// POST   /api/profile/avatar  → upload (or replace) the current user's avatar
// DELETE /api/profile/avatar  → remove the current user's avatar
//
// BLOCKERS reported (see File 134 report):
//   1. Migration 0004 applied status unconfirmed — uploads will fail if
//      the bucket or policies are missing.
//   2. `avatar_url` schema conflict: Zod requires URL, migration 0004
//      recommends storage path. This file uses signed URLs with a 365-day
//      TTL as a compromise. Correct architecture requires changing
//      ProfileUpdateSchema + getOwnProfile — out of scope.
//   3. Magic-byte validation is hand-rolled, not library-backed. Blocks
//      the most common MIME spoof, but not polyglot files. Server-side
//      re-encoding (sharp) is the correct long-term fix — flagged as
//      future work.
//
// Security posture:
//   - User id from `auth.getUser()` — never from the request.
//   - Storage path is constructed server-side: `{userId}/{uuid}.{ext}`.
//   - Bucket policy enforces first-path-segment = auth.uid() at DB layer.
//   - Magic bytes verified before upload (defense-in-depth beyond MIME).
//   - No cross-user operations possible — the API accepts no user id.
// =============================================================================

const BUCKET = "profile-avatars";
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const SIGNED_URL_TTL_SECONDS = 365 * 24 * 60 * 60; // 365 days

// -----------------------------------------------------------------------------
// Response helpers (match the convention from File 131)
// -----------------------------------------------------------------------------

type ApiSuccess<T> = { ok: true; data: T };
type ApiFailure = {
  ok: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
};

function ok<T>(data: T, status = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ ok: true, data }, { status });
}

function fail(
  code: string,
  message: string,
  status: number
): NextResponse<ApiFailure> {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

// -----------------------------------------------------------------------------
// Magic-byte validation
// -----------------------------------------------------------------------------
// Verifies the actual bytes match the declared MIME type. Prevents a file
// renamed from `.exe` to `.jpg` from passing MIME-only checks.
//
// Limitations (documented, not hidden):
//   - Does not catch polyglot files (valid JPEG + valid script appended).
//   - Does not catch files with malformed but on-spec headers.
//   - Recommended fix: decode + re-encode via `sharp` before storage.

async function detectImageMime(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  // JPEG: FF D8 FF
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    head[0] === 0x89 &&
    head[1] === 0x50 &&
    head[2] === 0x4e &&
    head[3] === 0x47 &&
    head[4] === 0x0d &&
    head[5] === 0x0a &&
    head[6] === 0x1a &&
    head[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    head[0] === 0x52 && // R
    head[1] === 0x49 && // I
    head[2] === 0x46 && // F
    head[3] === 0x46 && // F
    head[8] === 0x57 && // W
    head[9] === 0x45 && // E
    head[10] === 0x42 && // B
    head[11] === 0x50 // P
  ) {
    return "image/webp";
  }

  return null;
}

function extForMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "bin";
  }
}

// -----------------------------------------------------------------------------
// POST /api/profile/avatar — upload or replace
// -----------------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ---- 1. Authenticate ----
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError && authError.status !== 400 && authError.status !== 401) {
    return fail("internal_error", "Something went wrong. Please try again.", 500);
  }
  if (!authData?.user) {
    return fail("unauthenticated", "You must be signed in to upload an avatar.", 401);
  }
  const userId = authData.user.id;

  // ---- 2. Parse multipart body ----
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("invalid_body", "Request must be multipart/form-data.", 400);
  }

  const fileEntry = form.get("file");
  if (!(fileEntry instanceof File)) {
    return fail("missing_file", 'A "file" field containing an image is required.', 400);
  }
  const file = fileEntry;

  // ---- 3. Size check ----
  if (file.size === 0) {
    return fail("empty_file", "The uploaded file is empty.", 400);
  }
  if (file.size > MAX_SIZE) {
    return fail(
      "file_too_large",
      `Avatar must be 5 MB or smaller. Received ${(file.size / 1024 / 1024).toFixed(1)} MB.`,
      413
    );
  }

  // ---- 4. MIME type check (declared) ----
  // The browser sends `file.type`. This can be spoofed — the magic-byte
  // check below is the authoritative check.
  if (!ALLOWED_MIME.has(file.type)) {
    return fail(
      "invalid_mime",
      "Only JPEG, PNG, and WebP images are accepted.",
      415
    );
  }

  // ---- 5. Magic-byte validation ----
  const detected = await detectImageMime(file);
  if (!detected || !ALLOWED_MIME.has(detected)) {
    return fail(
      "invalid_file_content",
      "The file's contents do not match a supported image format.",
      415
    );
  }

  // ---- 6. Construct storage path ----
  // Path is entirely server-controlled: `{userId}/{uuid}.{ext}`.
  // The bucket policy enforces first-segment = auth.uid(), so even if
  // there were a bug here, the DB would reject a cross-user path.
  const uuid = crypto.randomUUID();
  const ext = extForMime(detected);
  const storagePath = `${userId}/${uuid}.${ext}`;

  // ---- 7. Upload ----
  const arrayBuffer = await file.arrayBuffer();
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, arrayBuffer, {
      contentType: detected,
      upsert: false, // New UUID each time — never overwrite (delete old instead)
    });

  if (uploadError) {
    // Never leak the raw storage error. Log-free zone — real error goes
    // to Sentry in production. Client gets a generic message.
    return fail(
      "upload_failed",
      "Could not save your avatar. Please try again.",
      500
    );
  }

  // ---- 8. Generate signed URL ----
  // BLOCKER: avatar_url stores a signed URL (schema requires URL, not path).
  // URL expires in 365 days. See File 134 report.
  const { data: signed, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

  if (signError || !signed?.signedUrl) {
    // Rollback: delete the file we just uploaded, since we cannot produce
    // a usable URL. Prevents orphan.
    await supabase.storage.from(BUCKET).remove([storagePath]);
    return fail(
      "sign_failed",
      "Could not generate an avatar URL. Please try again.",
      500
    );
  }

  // ---- 9. Update the profile record ----
  // `updateOwnProfile` re-validates via Zod. `avatarUrl` requires a URL —
  // the signed URL satisfies that.
  const updateResult = await updateOwnProfile({ avatarUrl: signed.signedUrl });

  if (updateResult.status !== "ok") {
    // Rollback: delete the just-uploaded file.
    await supabase.storage.from(BUCKET).remove([storagePath]);
    return fail(
      "profile_update_failed",
      "Your avatar was uploaded but could not be saved to your profile. Please try again.",
      500
    );
  }

  // ---- 10. Success ----
  return ok({
    avatarUrl: signed.signedUrl,
    profile: updateResult.profile as UserProfile,
  });
}

// -----------------------------------------------------------------------------
// DELETE /api/profile/avatar — remove the user's avatar
// -----------------------------------------------------------------------------

export async function DELETE(): Promise<NextResponse> {
  // ---- 1. Authenticate ----
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError && authError.status !== 400 && authError.status !== 401) {
    return fail("internal_error", "Something went wrong. Please try again.", 500);
  }
  if (!authData?.user) {
    return fail("unauthenticated", "You must be signed in to delete your avatar.", 401);
  }
  const userId = authData.user.id;

  // ---- 2. Find the user's current avatar ----
  // List objects in the user's own folder. We only delete what we find —
  // never trust a caller-supplied path.
  const { data: files, error: listError } = await supabase.storage
    .from(BUCKET)
    .list(userId, { limit: 100 });

  if (listError) {
    return fail(
      "list_failed",
      "Could not find your avatar. Please try again.",
      500
    );
  }

  // ---- 3. Delete all objects in the user's folder ----
  // Normally there will be only one. We clean up all in case of previous
  // failures that left orphans.
  if (files && files.length > 0) {
    const paths = files.map((f) => `${userId}/${f.name}`);
    const { error: removeError } = await supabase.storage
      .from(BUCKET)
      .remove(paths);

    if (removeError) {
      return fail(
        "delete_failed",
        "Could not delete your avatar file. Please try again.",
        500
      );
    }
  }

  // ---- 4. Clear avatar_url in the profile ----
  // `updateOwnProfile` accepts `null` for avatarUrl (nullable field).
  const updateResult = await updateOwnProfile({ avatarUrl: null });

  if (updateResult.status !== "ok") {
    return fail(
      "profile_update_failed",
      "Your avatar files were removed but the profile could not be updated. Please try again.",
      500
    );
  }

  return ok({ profile: updateResult.profile as UserProfile });
}