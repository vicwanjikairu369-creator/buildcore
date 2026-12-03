"use client";

import React, { useState, useCallback, useEffect } from "react";
import Image from "next/image";
import { Modal } from "./Modal";

// --- Types ---
export type ImageItem = {
  src: string;
  alt: string;
  title?: string;
  caption?: string;
};

type ImageViewerProps = {
  /** Single image mode */
  src?: string;
  /** Single image alt */
  alt?: string;
  /** Single image title */
  title?: string;
  /** Single image caption */
  caption?: string;
  /** Multiple image mode (takes priority over src) */
  images?: ImageItem[];
  /** Starting index for multiple images */
  initialIndex?: number;
  /** Aspect ratio (e.g., "16/9", "4/3", "1/1") */
  aspectRatio?: string;
  /** Fit mode */
  fit?: "contain" | "cover";
  /** Enable fullscreen on click */
  allowFullscreen?: boolean;
  /** Custom class for the outer wrapper */
  className?: string;
};

// --- Internal: Fullscreen Modal ---
function FullscreenViewer({
  images,
  index,
  onClose,
  onIndexChange,
}: {
  images: ImageItem[];
  index: number;
  onClose: () => void;
  onIndexChange: (i: number) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const current = images[index];

  const goPrev = useCallback(() => {
    if (images.length <= 1) return;
    setZoom(1);
    onIndexChange((index - 1 + images.length) % images.length);
  }, [index, images.length, onIndexChange]);

  const goNext = useCallback(() => {
    if (images.length <= 1) return;
    setZoom(1);
    onIndexChange((index + 1) % images.length);
  }, [index, images.length, onIndexChange]);

  // Keyboard nav
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(z + 0.5, 3));
      if (e.key === "-") setZoom((z) => Math.max(z - 0.5, 1));
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [goPrev, goNext]);

  if (!current) return null;

  return (
    <Modal open={true} onClose={onClose} title={current.title || current.alt || "Image"} size="xl" showCloseButton={false}>
      <div className="relative bg-[#171717] flex flex-col" style={{ height: "80vh" }}>
        {/* Header controls */}
        <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between p-3 bg-gradient-to-b from-black/60 to-transparent">
          <div className="text-white text-sm truncate max-w-[60%]">
            {current.title || current.alt}
            {images.length > 1 && (
              <span className="text-white/60 ml-2">
                {index + 1} / {images.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(z + 0.5, 3))}
              disabled={zoom >= 3}
              aria-label="Zoom in"
              className="w-9 h-9 flex items-center justify-center text-white hover:bg-white/20 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(z - 0.5, 1))}
              disabled={zoom <= 1}
              aria-label="Zoom out"
              className="w-9 h-9 flex items-center justify-center text-white hover:bg-white/20 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="w-9 h-9 flex items-center justify-center text-white hover:bg-white/20 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ml-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Image area */}
        <div className="flex-1 relative overflow-auto flex items-center justify-center">
          {images.length > 1 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.src}
            alt={current.alt}
            onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
            style={{
              transform: `scale(${zoom})`,
              transition: "transform 200ms ease-out",
              maxHeight: "100%",
              maxWidth: "100%",
              cursor: zoom > 1 ? "zoom-out" : "zoom-in",
            }}
            className="motion-reduce:transition-none select-none"
          />

          {images.length > 1 && (
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>

        {/* Caption */}
        {current.caption && (
          <div className="absolute bottom-0 left-0 right-0 z-20 p-3 bg-gradient-to-t from-black/60 to-transparent">
            <p className="text-white text-sm text-center">{current.caption}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

// --- Main Component ---
export function ImageViewer({
  src,
  alt,
  title,
  caption,
  images,
  initialIndex = 0,
  aspectRatio = "16/9",
  fit = "cover",
  allowFullscreen = false,
  className = "",
}: ImageViewerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(initialIndex);

  // Normalize to array
  const imageList: ImageItem[] =
    images && images.length > 0
      ? images
      : src && alt
      ? [{ src, alt, title, caption }]
      : [];

  if (imageList.length === 0) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F2F4F7] border border-[#E4E6EB] rounded-lg text-sm text-[#65676B] ${className}`}
        style={{ aspectRatio }}
      >
        No image provided
      </div>
    );
  }

  const current = imageList[viewerIndex] ?? imageList[0];
  if (!current) return null;
  const canNavigate = imageList.length > 1;
  const canFullscreen = allowFullscreen;

  const openViewer = () => {
    if (!canFullscreen) return;
    setViewerOpen(true);
  };

  return (
    <>
      <figure className={`group ${className}`}>
        {/* Image Container */}
        <div
          className={`relative w-full bg-[#F2F4F7] rounded-lg overflow-hidden border border-[#E4E6EB]
            ${canFullscreen ? "cursor-zoom-in" : ""}
          `}
          style={{ aspectRatio }}
          onClick={openViewer}
        >
          {/* Loading skeleton */}
          {isLoading && !hasError && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#F2F4F7]">
              <svg className="w-6 h-6 animate-spin text-[#0866FF]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          )}

          {/* Error fallback */}
          {hasError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[#F2F4F7]">
              <svg className="w-8 h-8 text-[#65676B] mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-xs text-[#65676B]">Image unavailable</p>
              <p className="text-[10px] text-[#65676B] mt-1 italic line-clamp-2">{current.alt}</p>
            </div>
          )}

          {/* Next.js Image (only if src starts with "/" or "http" - blob URLs use native img) */}
          {!hasError && current.src.startsWith("blob:") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.src}
              alt={current.alt}
              onLoad={() => setIsLoading(false)}
              onError={() => { setIsLoading(false); setHasError(true); }}
              className={`w-full h-full transition-opacity duration-300 motion-reduce:transition-none ${isLoading ? "opacity-0" : "opacity-100"} ${fit === "cover" ? "object-cover" : "object-contain"}`}
            />
          ) : !hasError ? (
            <Image
              src={current.src}
              alt={current.alt}
              fill
              onLoad={() => setIsLoading(false)}
              onError={() => { setIsLoading(false); setHasError(true); }}
              className={`transition-opacity duration-300 motion-reduce:transition-none ${isLoading ? "opacity-0" : "opacity-100"} ${fit === "cover" ? "object-cover" : "object-contain"}`}
            />
          ) : null}

          {/* Multi-image indicator */}
          {canNavigate && !isLoading && !hasError && (
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/60 text-white text-xs font-medium rounded">
              {viewerIndex + 1} / {imageList.length}
            </div>
          )}
        </div>

        {/* Title + Caption */}
        {(current.title || current.caption) && (
          <figcaption className="mt-2">
            {current.title && (
              <p className="text-sm font-semibold text-[#171717]">{current.title}</p>
            )}
            {current.caption && (
              <p className="text-xs text-[#65676B] mt-0.5">{current.caption}</p>
            )}
          </figcaption>
        )}
      </figure>

      {/* Fullscreen Modal */}
      {viewerOpen && (
        <FullscreenViewer
          images={imageList}
          index={viewerIndex}
          onClose={() => setViewerOpen(false)}
          onIndexChange={setViewerIndex}
        />
      )}
    </>
  );
}