"use client";

import React, { useState, useMemo } from "react";
import { LoadingState } from "./LoadingState";
import { ErrorState } from "./ErrorState";

// --- Types ---
type DocumentPreviewProps = {
  /** Document URL (must be trusted/authorized) */
  src: string;
  /** Document title */
  title?: string;
  /** Filename (used for extension detection and download) */
  filename?: string;
  /** Optional MIME type (used if available; otherwise inferred from filename) */
  mimeType?: string;
  /** File size in bytes (optional, displayed if provided) */
  fileSize?: number;
  /** Description below the title */
  description?: string;
  /** Enable download action */
  allowDownload?: boolean;
  /** Download filename override */
  downloadFilename?: string;
  /** Enable fullscreen PDF viewing */
  allowFullscreen?: boolean;
  /** Custom class for outer wrapper */
  className?: string;
};

// --- Helpers ---
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

/** Extract file extension from a filename or path */
const getExtension = (filenameOrPath?: string): string => {
  if (!filenameOrPath) return "";
  const cleaned = (filenameOrPath.split("?")[0] ?? "").split("#")[0] ?? "";
  const dotIndex = cleaned.lastIndexOf(".");
  if (dotIndex === -1) return "";
  return cleaned.slice(dotIndex + 1).toLowerCase();
};

/** Classify document type */
type DocKind = "pdf" | "office" | "image" | "unsupported";

const classifyDocument = (mimeType?: string, filename?: string): DocKind => {
  const mime = (mimeType || "").toLowerCase();
  const ext = getExtension(filename);

  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (
    mime.includes("officedocument") ||
    mime === "application/msword" ||
    mime === "application/vnd.ms-excel" ||
    mime === "application/vnd.ms-powerpoint" ||
    ["docx", "doc", "xlsx", "xls", "pptx", "ppt"].includes(ext)
  ) {
    return "office";
  }
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext) || mime.startsWith("image/")) {
    return "image";
  }
  return "unsupported";
};

/** Validate URL scheme — block javascript:, data:, vbscript: */
const isSafeUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url, "https://placeholder.buildcore.app");
    return ["http:", "https:", "blob:"].includes(parsed.protocol);
  } catch {
    // Relative URLs like "/docs/file.pdf" fail with `new URL` without base
    // Those are safe by convention (same-origin)
    return url.startsWith("/");
  }
};

// --- Office icon (reused across states) ---
const FileIcon = () => (
  <svg className="w-10 h-10 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

export function DocumentPreview({
  src,
  title,
  filename,
  mimeType,
  fileSize,
  description,
  allowDownload = true,
  downloadFilename,
  allowFullscreen = true,
  className = "",
}: DocumentPreviewProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const kind = useMemo(() => classifyDocument(mimeType, filename || src), [mimeType, filename, src]);
  const safe = useMemo(() => isSafeUrl(src), [src]);
  const effectiveFilename = downloadFilename || filename || title || "document";

  // --- Security: reject unsafe URLs immediately ---
  if (!safe) {
    return (
      <div className={`w-full ${className}`}>
        <ErrorState
          variant="compact"
          title="Cannot preview this document"
          description="The document source uses an unsupported or unsafe URL scheme."
        />
      </div>
    );
  }

  // --- File info card (shared across all document types) ---
  const fileInfo = (
    <div className="flex items-start justify-between gap-4 p-3 bg-[#F2F4F7] border border-[#E4E6EB] rounded-lg">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="shrink-0 w-10 h-10 flex items-center justify-center bg-white border border-[#E4E6EB] rounded-md">
          <FileIcon />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#171717] truncate">
            {title || filename || "Document"}
          </p>
          <p className="text-xs text-[#65676B] mt-0.5">
            {filename && <span className="font-mono">{filename}</span>}
            {filename && fileSize !== undefined && " · "}
            {fileSize !== undefined && formatFileSize(fileSize)}
          </p>
        </div>
      </div>

      {allowDownload && (
        <a
          href={src}
          download={effectiveFilename}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0866FF] bg-white border border-[#E4E6EB] rounded-md hover:bg-[#0866FF]/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1"
          aria-label={`Download ${effectiveFilename}`}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span className="hidden sm:inline">Download</span>
        </a>
      )}
    </div>
  );

  // --- IMAGE: simple inline display ---
  if (kind === "image") {
    return (
      <div className={`w-full space-y-3 ${className}`}>
        {fileInfo}
        <div className="relative w-full bg-[#F2F4F7] border border-[#E4E6EB] rounded-lg overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={title || filename || "Document preview"}
            onLoad={() => setIsLoading(false)}
            onError={() => { setIsLoading(false); setHasError(true); }}
            className="w-full h-auto max-h-[600px] object-contain"
          />
        </div>
      </div>
    );
  }

  // --- OFFICE / UNSUPPORTED: no native preview ---
  if (kind === "office" || kind === "unsupported") {
    const isOffice = kind === "office";
    return (
      <div className={`w-full space-y-3 ${className}`}>
        {fileInfo}
        <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-[#F2F4F7]/50 border border-dashed border-[#E4E6EB] rounded-lg">
          <FileIcon />
          <p className="text-sm font-semibold text-[#171717] mt-3">
            {isOffice ? "Preview not available in browser" : "Unsupported document type"}
          </p>
          <p className="text-xs text-[#65676B] mt-1 max-w-md">
            {isOffice
              ? `Browsers cannot display .${getExtension(filename || src)} files directly. Download the file to open it in a compatible application.`
              : `This document type cannot be previewed. Please download it to view the contents.`}
          </p>
          {allowDownload && (
            <a
              href={src}
              download={effectiveFilename}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0866FF] rounded-md hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download to view
            </a>
          )}
        </div>
      </div>
    );
  }

  // --- PDF: native iframe preview ---
  return (
    <div className={`w-full space-y-3 ${className}`}>
      {fileInfo}
      {description && (
        <p className="text-xs text-[#65676B]">{description}</p>
      )}

      <div className="relative w-full bg-[#F2F4F7] border border-[#E4E6EB] rounded-lg overflow-hidden">
        {/* Loading state */}
        {isLoading && !hasError && (
          <div className="absolute inset-0 z-10 bg-white flex items-center justify-center">
            <LoadingState variant="compact" message="Loading document..." />
          </div>
        )}

        {/* Error state */}
        {hasError && (
          <div className="relative" style={{ minHeight: "400px" }}>
            <ErrorState
              title="Unable to load document"
              description="The document could not be loaded. Check your connection or download the file to view it."
              onRetry={() => {
                setHasError(false);
                setIsLoading(true);
              }}
              onSecondaryAction={allowDownload ? () => window.open(src, "_blank") : undefined}
              secondaryLabel={allowDownload ? "Open in new tab" : undefined}
            />
          </div>
        )}

        {/* Iframe with PDF */}
        {!hasError && (
          <iframe
            src={src}
            title={title || filename || "Document preview"}
            onLoad={() => setIsLoading(false)}
            onError={() => { setIsLoading(false); setHasError(true); }}
            sandbox="allow-same-origin allow-scripts"
            referrerPolicy="no-referrer"
            className="w-full border-0"
            style={{ height: "600px", minHeight: "400px" }}
          />
        )}
      </div>

      {/* Fullscreen link */}
      {allowFullscreen && !hasError && (
        <div className="flex justify-end">
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0866FF] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            Open in new tab
          </a>
        </div>
      )}
    </div>
  );
}