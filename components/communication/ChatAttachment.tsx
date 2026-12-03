"use client";

import * as React from "react";
import type { MessageAttachment } from "./types";

// =============================================================================
// BUILDCORE SOLUTIONS — ChatAttachment
// Reusable presentation component for a single file attachment inside a chat.
// 
// Responsibilities:
// - Renders file type icons (PDF, Word, Excel, Image, Video, Audio, Generic)
// - Displays metadata: name, size, optional thumbnail, optional date.
// - Handles truncation, loading states, and failed states.
// - Exposes optional action callbacks (open, download, remove).
// 
// NOT responsible for:
// - Uploading, file processing, or backend storage.
// - Claiming files are "safe" or "scanned" unless explicitly passed a verified 
//   status by the parent component.
// 
// Palette: white / black / blue / grey-light / grey-medium / success / warning.
// Absolutely no purple.
// =============================================================================

export interface ChatAttachmentProps {
  attachment: MessageAttachment;
  /** Visual context determines text colors. */
  variant?: "incoming" | "outgoing";
  
  /** Optional callbacks provided by the parent. */
  onOpen?: (attachment: MessageAttachment) => void;
  onDownload?: (attachment: MessageAttachment) => void;
  onRemove?: (attachment: MessageAttachment) => void;
  disabled?: boolean;
  className?: string;
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function formatBytes(bytes?: number): string | null {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return null;
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function formatDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function getFileTypeInfo(name: string, mimeType?: string) {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  
  if (mimeType?.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ext)) {
    return { icon: <ImageIcon />, label: "Image", colorClass: "text-blue" };
  }
  if (ext === "pdf" || mimeType === "application/pdf") {
    return { icon: <PdfIcon />, label: "PDF", colorClass: "text-amber" };
  }
  if (["doc", "docx"].includes(ext) || mimeType?.includes("word")) {
    return { icon: <WordIcon />, label: "Word", colorClass: "text-blue" };
  }
  if (["xls", "xlsx", "csv"].includes(ext) || mimeType?.includes("excel") || mimeType?.includes("spreadsheet")) {
    return { icon: <ExcelIcon />, label: "Excel", colorClass: "text-green" };
  }
  if (mimeType?.startsWith("video/") || ["mp4", "mov", "webm", "avi"].includes(ext)) {
    return { icon: <VideoIcon />, label: "Video", colorClass: "text-black" };
  }
  if (mimeType?.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a"].includes(ext)) {
    return { icon: <AudioIcon />, label: "Audio", colorClass: "text-black" };
  }
  return { icon: <GenericFileIcon />, label: "File", colorClass: "text-grey-medium" };
}

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export function ChatAttachment({
  attachment,
  onOpen,
  onDownload,
  onRemove,
  disabled = false,
  className = "",
}: ChatAttachmentProps) {
  const status = attachment.status ?? "ready";
  const sizeStr = formatBytes(attachment.size);
  const dateStr = formatDate(attachment.date);
  const fileType = getFileTypeInfo(attachment.name, attachment.mimeType);

  const containerClasses =
    `relative mt-2 flex min-w-0 w-full items-center gap-2 overflow-hidden rounded-[4px] border border-[#E4E7EC] bg-white px-2 py-2 sm:gap-3 sm:px-3 ${className}`.trim();

  // --- STATE: Failed ---
  if (status === "failed") {
    return (
      <div
        className={`${containerClasses} border-amber/40 bg-amber/5`}
        role="status"
        aria-label={`Upload failed: ${attachment.name}`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-white text-amber">
          <AlertIcon />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="truncate text-[12px] font-medium text-black line-through opacity-70">
            {attachment.name}
          </span>
          <span className="text-[11px] text-amber">
            Upload failed
          </span>
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(attachment)}
            disabled={disabled}
            className="shrink-0 rounded-sm p-1 text-grey-medium hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={`Remove ${attachment.name}`}
          >
            <CloseIcon />
          </button>
        )}
      </div>
    );
  }

  // --- STATE: Uploading ---
  if (status === "uploading") {
    return (
      <div
        className={containerClasses}
        role="status"
        aria-label={`Uploading ${attachment.name}${attachment.progress === undefined ? "" : `, ${attachment.progress}%`}`}
      >
        <div 
          className="absolute bottom-0 left-0 h-[2px] bg-blue transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, attachment.progress ?? 0))}%` }}
          aria-hidden="true"
        />
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-grey-light text-blue">
          <SpinnerIcon className="h-4 w-4 animate-spin motion-reduce:animate-none" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="truncate text-[12px] font-medium text-black">
            {attachment.name}
          </span>
          <span className="text-[11px] text-grey-medium">
            Uploading... {attachment.progress !== undefined ? `${attachment.progress}%` : ""}
          </span>
        </div>
      </div>
    );
  }

  // --- STATE: Restricted ---
  if (status === "restricted") {
    return (
      <div
        className={`${containerClasses} bg-grey-light`}
        role="status"
        aria-label={`Access restricted: ${attachment.name}`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-white text-grey-medium">
          <LockIcon />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="truncate text-[12px] font-medium text-grey-medium">
            {attachment.name}
          </span>
          <span className="text-[11px] text-grey-medium">
            Access restricted
          </span>
        </div>
      </div>
    );
  }

  // --- STATE: Ready (Default) ---
  return (
    <div className={`${containerClasses} ${onOpen ? "hover:bg-black/[0.02]" : ""}`}>
      {attachment.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={attachment.thumbnailUrl}
          alt=""
          className="h-9 w-9 shrink-0 rounded-sm bg-grey-light object-cover"
        />
      ) : (
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-grey-light ${fileType.colorClass}`}>
          {fileType.icon}
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <span className="truncate text-[12px] font-medium text-black" title={attachment.name}>
          {attachment.name}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[11px] text-grey-medium">
          <span>{fileType.label}</span>
          {sizeStr && <span>{sizeStr}</span>}
          {dateStr && <span>{dateStr}</span>}
        </div>
        {attachment.description && (
          <span className="truncate text-[11px] text-grey-medium">
            {attachment.description}
          </span>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
        {onOpen && (
          <button
            type="button"
            onClick={() => onOpen(attachment)}
            disabled={disabled}
            aria-label={`Open ${attachment.name}`}
            className="min-h-9 rounded-sm px-2 text-[11px] font-medium text-blue hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            Open
          </button>
        )}
        {onDownload && (
          <button
            type="button"
            onClick={() => onDownload(attachment)}
            disabled={disabled}
            aria-label={`Download ${attachment.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-grey-medium hover:bg-grey-light hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            <DownloadIcon />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(attachment)}
            disabled={disabled}
            aria-label={`Remove ${attachment.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-grey-medium hover:bg-grey-light hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CloseIcon />
          </button>
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Icons (Inline SVGs to avoid external dependencies)
// -----------------------------------------------------------------------------

function GenericFileIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6" />
      <path d="M9 13h6" />
      <path d="M9 17h6" />
    </svg>
  );
}

function WordIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>
  );
}

function ExcelIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6" />
      <path d="M8 13h2" />
      <path d="M14 13h2" />
      <path d="M8 17h2" />
      <path d="M14 17h2" />
    </svg>
  );
}

function VideoIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m22 8-6 4 6 4V8Z" />
      <rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
    </svg>
  );
}

function AudioIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

function SpinnerIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={`h-4 w-4 ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}