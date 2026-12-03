"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Avatar Uploader
//
// Reusable avatar upload component. Used in /settings/profile now, and
// intended for any future UI where a user replaces their avatar.
//
// Architecture:
//   - Does NOT talk to Supabase Storage directly. All uploads go through
//     /api/profile/avatar (File 134). The API validates MIME, size, magic
//     bytes, enforces ownership, and generates signed URLs.
//   - This component does the following itself:
//       * File picker (hidden input, styled button)
//       * Object URL preview (revoked on cleanup — no memory leak)
//       * Client-side pre-validation (size, MIME type)
//       * Optimistic UI state ("Uploading…")
//       * On success: replace preview with server's URL
//       * On failure: keep old avatar, show error
//       * Remove flow with native confirmation
//
// Security:
//   - Client-side validation here is UX feedback only. The server is the
//     authoritative validator (see File 134). Do not rely on client checks.
//   - No storage credentials in this file.
//   - No direct Supabase access — respects the API boundary.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB — matches server
const ACCEPTED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
type AcceptedMime = (typeof ACCEPTED_MIME)[number];

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

type UploaderState =
  | { kind: "idle" }
  | { kind: "uploading" }
  | { kind: "deleting" }
  | { kind: "error"; message: string };

interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
}
interface ApiErrorResponse {
  ok: false;
  error: { code: string; message: string };
}
type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

interface AvatarResponse {
  avatarUrl?: string;
  profile?: { avatarUrl: string | null };
}

export interface AvatarUploaderProps {
  /** Current avatar URL, or null. Passed in from the parent's profile state. */
  currentUrl: string | null;
  /** Name used to derive initials fallback. */
  name: string;
  /**
   * Called after a successful upload or delete with the new URL.
   * Parent is expected to update its own state and any dependent UI.
   */
  onAvatarChange: (newUrl: string | null) => void;
  /** Optional: disable all controls. */
  disabled?: boolean;
}

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

export function AvatarUploader({
  currentUrl,
  name,
  onAvatarChange,
  disabled = false,
}: AvatarUploaderProps) {
  const [state, setState] = React.useState<UploaderState>({ kind: "idle" });
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const busy = state.kind === "uploading" || state.kind === "deleting";

  // ---- Object URL cleanup ----
  // Every time `previewUrl` changes to a new object URL, the old one is
  // revoked. When the component unmounts, the last preview URL is revoked.
  // This prevents "URL.createObjectURL" memory leaks.
  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // ---- Derived display URL ----
  // Prefer the local preview (during upload) over the committed URL.
  const displayedUrl = previewUrl ?? currentUrl;

  // ---- File picker ----
  const openPicker = () => {
    if (busy || disabled) return;
    fileInputRef.current?.click();
  };

  const handleFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    // Always reset so selecting the same file twice re-triggers onChange.
    e.target.value = "";
    if (!file) return;

    // ---- Client-side pre-validation (UX only) ----
    if (file.size === 0) {
      setState({ kind: "error", message: "That file is empty." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setState({
        kind: "error",
        message: `Avatar must be 5 MB or smaller. Your file is ${(
          file.size /
          1024 /
          1024
        ).toFixed(1)} MB.`,
      });
      return;
    }
    if (!ACCEPTED_MIME.includes(file.type as AcceptedMime)) {
      setState({
        kind: "error",
        message: "Only JPEG, PNG, and WebP images are accepted.",
      });
      return;
    }

    // ---- Create object URL preview ----
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setState({ kind: "uploading" });

    // ---- Build multipart body ----
    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: form,
        // NOTE: do NOT set Content-Type — the browser sets multipart
        // boundary automatically. Setting it manually breaks parsing.
      });

      const json = (await res.json()) as ApiResponse<AvatarResponse>;

      if (!res.ok || !json.ok) {
        const message =
          !json.ok ? json.error.message : "Avatar upload failed.";
        setState({ kind: "error", message });
        // Revert the optimistic preview — the old avatar remains visible.
        URL.revokeObjectURL(objUrl);
        setPreviewUrl(null);
        return;
      }

      // Success — commit the server's URL.
      const newUrl = json.data.avatarUrl ?? json.data.profile?.avatarUrl ?? null;
      onAvatarChange(newUrl);
      URL.revokeObjectURL(objUrl);
      setPreviewUrl(null);
      setState({ kind: "idle" });
    } catch {
      setState({
        kind: "error",
        message: "Could not reach the server. Check your connection.",
      });
      URL.revokeObjectURL(objUrl);
      setPreviewUrl(null);
    }
  };

  // ---- Remove avatar ----
  const handleRemove = async () => {
    if (busy || disabled) return;
    const confirmed = window.confirm(
      "Remove your profile picture? This cannot be undone."
    );
    if (!confirmed) return;

    setState({ kind: "deleting" });
    try {
      const res = await fetch("/api/profile/avatar", {
        method: "DELETE",
      });
      const json = (await res.json()) as ApiResponse<AvatarResponse>;
      if (!res.ok || !json.ok) {
        const message =
          !json.ok ? json.error.message : "Could not remove your avatar.";
        setState({ kind: "error", message });
        return;
      }
      onAvatarChange(null);
      setState({ kind: "idle" });
    } catch {
      setState({
        kind: "error",
        message: "Could not reach the server. Check your connection.",
      });
    }
  };

  // ---- Rendering ----
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      {/* ---- Avatar preview ---- */}
      <div className="relative shrink-0">
        {displayedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayedUrl}
            alt={`${name}'s avatar`}
            className="h-24 w-24 rounded-full object-cover ring-1 ring-[#E4E7EC]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-24 w-24 items-center justify-center rounded-full bg-grey-light text-[28px] font-semibold text-grey-medium ring-1 ring-[#E4E7EC]"
          >
            {initials || "?"}
          </span>
        )}

        {/* Uploading overlay */}
        {state.kind === "uploading" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />
          </div>
        )}
        {state.kind === "deleting" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />
          </div>
        )}
      </div>

      {/* ---- Actions ---- */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:items-start">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openPicker}
            disabled={busy || disabled}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {currentUrl ? "Change photo" : "Upload photo"}
          </button>
          {currentUrl && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy || disabled}
              className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              Remove
            </button>
          )}
        </div>

        <p className="text-[12px] leading-snug text-grey-medium">
          JPEG, PNG, or WebP. Up to 5 MB.
        </p>

        {state.kind === "error" && (
          <p
            role="alert"
            className="text-[12px] leading-snug text-[#E6A23C]"
          >
            {state.message}
          </p>
        )}
      </div>

      {/* Hidden file input — replaced by the styled button above */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_MIME.join(",")}
        onChange={handleFileSelect}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
    </div>
  );
}