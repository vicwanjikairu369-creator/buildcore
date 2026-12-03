"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Alert
// Inline banner (docs/DESIGN_SYSTEM.md §5.11): 1px border, tinted fill, icon,
// body-s text, optional action, optional dismiss.
//
// Variants:
//   success  green tint        info     blue tint      warning  amber tint
//   error    black fill (the "Critical" treatment; there is no red)
//   neutral  light-grey fill, no icon
//
// Type is never colour alone: each variant has its own glyph (check, i, !, x)
// and a screen-reader-only type label ("Warning: ..."). Icons are a status-
// coloured disc with a black or white glyph, so the glyph keeps its contrast
// even where a coloured icon on a tint would fall below 3:1 (§2.5).
//
// Announcements: error -> role="alert" (assertive); all others -> role="status"
// (polite). Override with the `role` prop for content that is already on screen
// at page load and should not be announced.
//
// Dismissal is local state (no global store). Per §5.11 critical banners are not
// dismissible, so `dismissible` is ignored for variant="error".
// "use client" is needed only for that dismiss state.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber only.
// =============================================================================

export type AlertVariant = "success" | "info" | "warning" | "error" | "neutral";

export interface AlertProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  variant?: AlertVariant;
  title?: React.ReactNode;
  /** Replaces the default icon. Pass null or false for no icon. */
  icon?: React.ReactNode;
  /** Buttons or links shown below the message. */
  action?: React.ReactNode;
  /** Shows a dismiss button. Ignored for variant="error". */
  dismissible?: boolean;
  onDismiss?: () => void;
  /** Translated accessible name for the dismiss button. */
  dismissLabel?: string;
  /** Translated screen-reader prefix ("Success", "Warning" ...). "" removes it. */
  typeLabel?: string;
}

const VARIANTS: Record<
  AlertVariant,
  { box: string; disc: string; glyph: string; label: string }
> = {
  success: {
    box: "border-green bg-green/12 text-black [&_a]:text-black",
    disc: "bg-green text-black",
    glyph: "M20 6 9 17l-5-5",
    label: "Success",
  },
  info: {
    box: "border-blue bg-blue/10 text-black [&_a]:text-black",
    disc: "bg-blue text-white",
    glyph: "M12 11v5M12 8h.01",
    label: "Information",
  },
  warning: {
    box: "border-amber bg-amber/16 text-black [&_a]:text-black",
    disc: "bg-amber text-black",
    glyph: "M12 7v6M12 17h.01",
    label: "Warning",
  },
  error: {
    box: "border-black bg-black text-white [&_a]:text-white",
    disc: "bg-amber text-black",
    glyph: "m8 8 8 8M16 8l-8 8",
    label: "Error",
  },
  neutral: {
    box: "border-border-hairline bg-grey-light text-black [&_a]:text-black",
    disc: "",
    glyph: "",
    label: "",
  },
};

export function Alert({
  variant = "info",
  title,
  icon,
  action,
  dismissible = false,
  onDismiss,
  dismissLabel = "Dismiss",
  typeLabel,
  role,
  className = "",
  children,
  ...rest
}: AlertProps) {
  const [open, setOpen] = React.useState(true);
  if (!open) return null;

  const v = VARIANTS[variant];
  const canDismiss = dismissible && variant !== "error";
  const srLabel = typeLabel ?? v.label;

  // undefined -> default icon; null/false -> none; anything else -> custom.
  const iconNode =
    icon === undefined ? (
      v.glyph ? (
        <span
          className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${v.disc}`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3 w-3"
          >
            <path d={v.glyph} />
          </svg>
        </span>
      ) : null
    ) : (
      icon || null
    );

  return (
    <div
      {...rest}
      role={role ?? (variant === "error" ? "alert" : "status")}
      className={`flex w-full items-start gap-3 rounded-md border p-4 text-[14px] leading-snug [&_a]:underline ${v.box} ${className}`.trim()}
    >
      {iconNode && (
        <span aria-hidden="true" className="flex shrink-0">
          {iconNode}
        </span>
      )}

      <div className="min-w-0 flex-1 break-words">
        {srLabel && <span className="sr-only">{srLabel}: </span>}
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
        {action && <div className="mt-3 flex flex-wrap items-center gap-2">{action}</div>}
      </div>

      {canDismiss && (
        <button
          type="button"
          aria-label={dismissLabel}
          onClick={() => {
            setOpen(false);
            onDismiss?.();
          }}
          className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-black hover:bg-black/4"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            className="h-4 w-4"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}