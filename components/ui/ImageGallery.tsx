"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import { ImageViewer } from "./ImageViewer";

// --- Types ---
export type GalleryImage = {
  id: string;
  src: string;
  alt: string;
  title?: string;
  caption?: string;
  category?: string;
};

type ImageGalleryProps = {
  images: GalleryImage[];
  /** Number of columns on desktop (2, 3, or 4) */
  columns?: 2 | 3 | 4;
  /** Aspect ratio for each thumbnail (e.g., "4/3", "1/1", "16/9") */
  aspectRatio?: string;
  /** Fit mode for thumbnails */
  fit?: "cover" | "contain";
  /** Allow clicking to open the fullscreen viewer */
  enableViewer?: boolean;
  /** Show a category filter bar (only if images have categories) */
  enableFilter?: boolean;
  /** Custom class for the wrapper */
  className?: string;
  /** Content when no images provided */
  emptyContent?: React.ReactNode;
};

// --- Grid column config ---
const COLUMN_MAP: Record<2 | 3 | 4, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
};

// --- Individual Thumbnail ---
function GalleryThumb({
  image,
  index,
  aspectRatio,
  fit,
  onClick,
}: {
  image: GalleryImage;
  index: number;
  aspectRatio: string;
  fit: "cover" | "contain";
  onClick: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const isBlob = image.src.startsWith("blob:");
  const overlayText = `View ${image.title || image.alt}${image.category ? ` (${image.category})` : ""}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={overlayText}
      className="group relative block w-full text-left bg-[#F2F4F7] rounded-lg overflow-hidden border border-[#E4E6EB] transition-all hover:border-[#0866FF] hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2 motion-reduce:transition-none"
      style={{ aspectRatio }}
    >
      {/* Loading spinner */}
      {!loaded && !error && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg className="w-5 h-5 animate-spin text-[#0866FF]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
          <svg className="w-6 h-6 text-[#65676B] mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="text-[10px] text-[#65676B] truncate w-full">{image.alt}</span>
        </div>
      )}

      {/* Image */}
      {!error && isBlob ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.src}
          alt={image.alt}
          loading={index < 4 ? "eager" : "lazy"}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          className={`w-full h-full transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"} ${fit === "cover" ? "object-cover" : "object-contain"}`}
        />
      ) : !error ? (
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          loading={index < 4 ? "eager" : "lazy"}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          className={`transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"} ${fit === "cover" ? "object-cover" : "object-contain"}`}
        />
      ) : null}

      {/* Hover overlay with zoom icon */}
      {loaded && !error && (
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center pointer-events-none motion-reduce:transition-none">
          <svg
            className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity motion-reduce:transition-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      )}

      {/* Caption strip */}
      {image.title && (
        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/70 to-transparent pointer-events-none">
          <p className="text-white text-xs font-semibold truncate">{image.title}</p>
          {image.category && (
            <p className="text-white/70 text-[10px] truncate">{image.category}</p>
          )}
        </div>
      )}
    </button>
  );
}

// --- Main Component ---
export function ImageGallery({
  images,
  columns = 3,
  aspectRatio = "4/3",
  fit = "cover",
  enableViewer = true,
  enableFilter = true,
  className = "",
  emptyContent,
}: ImageGalleryProps) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Get unique categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    images.forEach((img) => img.category && set.add(img.category));
    return Array.from(set);
  }, [images]);

  const showFilter = enableFilter && categories.length > 1;

  // Filtered images
  const filteredImages = useMemo(() => {
    if (!activeCategory) return images;
    return images.filter((img) => img.category === activeCategory);
  }, [images, activeCategory]);

  // --- Empty state ---
  if (images.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        {emptyContent || (
          <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-[#E4E6EB] rounded-lg bg-[#F2F4F7]/30">
            <svg className="w-10 h-10 text-[#65676B] mb-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-sm font-medium text-[#171717]">No images</p>
            <p className="text-xs text-[#65676B] mt-1">Images will appear here once added.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`}>
      {/* Category Filter Bar */}
      {showFilter && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] ${
              activeCategory === null
                ? "bg-[#0866FF] text-white"
                : "bg-[#F2F4F7] text-[#171717] hover:bg-[#E4E6EB]"
            }`}
          >
            All ({images.length})
          </button>
          {categories.map((cat) => {
            const count = images.filter((img) => img.category === cat).length;
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] ${
                  isActive
                    ? "bg-[#0866FF] text-white"
                    : "bg-[#F2F4F7] text-[#171717] hover:bg-[#E4E6EB]"
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Empty filtered state */}
      {filteredImages.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#65676B]">
          No images in this category.
        </div>
      ) : (
        // Grid
        <ul className={`grid ${COLUMN_MAP[columns]} gap-3 md:gap-4`}>
          {filteredImages.map((image, index) => (
            <li key={image.id}>
              <GalleryThumb
                image={image}
                index={index}
                aspectRatio={aspectRatio}
                fit={fit}
                onClick={() => enableViewer && setViewerIndex(index)}
              />
            </li>
          ))}
        </ul>
      )}

      {/* Fullscreen Viewer */}
      {enableViewer && viewerIndex !== null && (
        <ImageViewer
          images={filteredImages.map((img) => ({
            src: img.src,
            alt: img.alt,
            title: img.title,
            caption: img.caption,
          }))}
          initialIndex={viewerIndex}
          allowFullscreen
          aspectRatio={aspectRatio}
        />
      )}
    </div>
  );
}