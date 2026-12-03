"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Avatar
// Circular profile image with automatic fallback to initials (or a neutral
// person icon) when there is no image or it fails to load.
//
// Needs "use client" only for the image-error fallback (useState + onError).
// Uses a plain <img> rather than next/image: avatars come from arbitrary hosts
// (Supabase Storage, Cloudinary) and next/image would require remotePatterns
// configuration in next.config. Fixed width/height prevent layout shift.
//
// Accessibility:
//  - Accessible name = `alt`, else `name`. Pass alt="" (or neither) when the
//    person's name is already shown next to the avatar, to avoid repetition.
//  - Status and verified marks are visual only (aria-hidden); the same
//    information is exposed as screen-reader text.
//  - Status is not colour alone: offline is a hollow ring, online/away are filled.
//
// Palette: white / black / grey-light / grey-medium / green / amber only.
// Initials are black on grey-light (15.6:1). The verified mark is a white check
// on green (3.24:1, meets the 3:1 requirement for graphics, §2.5).
// =============================================================================

export type AvatarSize = "sm" | "md" | "lg" | "xl";
export type AvatarStatus = "online" | "away" | "offline";

export interface AvatarProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Image URL. Missing, empty or failing URLs fall back to initials. */
  src?: string | null;
  /** Accessible name for the avatar. Use "" to mark it decorative. */
  alt?: string;
  /** Person or organisation name. Used for initials and as the default accessible name. */
  name?: string;
  /** Explicit initials (overrides those derived from `name`). */
  initials?: string;
  size?: AvatarSize;
  status?: AvatarStatus;
  /** Translated status text for screen readers. Defaults to English. */
  statusLabel?: string;
  verified?: boolean;
  /** Translated "Verified" text for screen readers. Defaults to English. */
  verifiedLabel?: string;
}

const SIZES: Record<
  AvatarSize,
  { px: number; box: string; text: string; dot: string; mark: string }
> = {
  sm: { px: 32, box: "h-8 w-8", text: "text-[12px]", dot: "h-2.5 w-2.5", mark: "h-3.5 w-3.5" },
  md: { px: 40, box: "h-10 w-10", text: "text-[14px]", dot: "h-3 w-3", mark: "h-4 w-4" },
  lg: { px: 64, box: "h-16 w-16", text: "text-[20px]", dot: "h-4 w-4", mark: "h-5 w-5" },
  xl: { px: 96, box: "h-24 w-24", text: "text-[32px]", dot: "h-5 w-5", mark: "h-6 w-6" },
};

const STATUS_STYLES: Record<AvatarStatus, string> = {
  online: "bg-green",
  away: "bg-amber",
  offline: "border-2 border-grey-medium bg-white", // hollow ring
};

const STATUS_LABELS: Record<AvatarStatus, string> = {
  online: "Online",
  away: "Away",
  offline: "Offline",
};

/** First letter of the first and last words, e.g. "Mama Njeri Wanjiku" -> "MW". */
function getInitials(name?: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const firstWord = words[0] ?? "";
  const lastWord = words.length > 1 ? (words[words.length - 1] ?? "") : "";
  const first = Array.from(firstWord)[0] ?? "";
  const last = lastWord ? (Array.from(lastWord)[0] ?? "") : "";
  return first + last;
}

export function Avatar({
  src,
  alt,
  name,
  initials,
  size = "md",
  status,
  statusLabel,
  verified = false,
  verifiedLabel = "Verified",
  className = "",
  ...rest
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const imgRef = React.useRef<HTMLImageElement>(null);

  // A new src gets a fresh attempt, because only the failed URL is remembered.
  const imageSrc = src && failedSrc !== src ? src : null;

  // An image can fail before React attaches onError (server-rendered HTML).
  React.useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailedSrc(imageSrc);
    }
  }, [imageSrc]);

  const s = SIZES[size];
  const label = alt ?? name ?? "";
  const text = (initials ?? getInitials(name)).trim().toLocaleUpperCase();

  // Image: the <img> carries the alt text. Fallback: the circle is the image.
  const circleA11y = imageSrc
    ? {}
    : label
      ? { role: "img", "aria-label": label }
      : { "aria-hidden": true as const };

  return (
    <span {...rest} className={`relative inline-flex shrink-0 ${className}`.trim()}>
      <span
        {...circleA11y}
        className={`${s.box} inline-flex items-center justify-center overflow-hidden rounded-full border border-border-hairline bg-grey-light`}
      >
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element -- see header note
          <img
            ref={imgRef}
            src={imageSrc}
            alt={label}
            width={s.px}
            height={s.px}
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(imageSrc)}
            className="h-full w-full object-cover"
          />
        ) : text ? (
          <span
            aria-hidden="true"
            className={`select-none font-semibold leading-none text-black ${s.text}`}
          >
            {text}
          </span>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-[55%] w-[55%] text-grey-medium"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" />
          </svg>
        )}
      </span>

      {verified && (
        <>
          <span
            aria-hidden="true"
            className={`absolute end-0 top-0 inline-flex items-center justify-center rounded-full bg-green text-white ring-2 ring-white ${s.mark}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[62%] w-[62%]"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <span className="sr-only">{verifiedLabel}</span>
        </>
      )}

      {status && (
        <>
          <span
            aria-hidden="true"
            className={`absolute bottom-0 end-0 rounded-full ring-2 ring-white ${s.dot} ${STATUS_STYLES[status]}`}
          />
          <span className="sr-only">{statusLabel ?? STATUS_LABELS[status]}</span>
        </>
      )}
    </span>
  );
}