"use client";

import * as React from "react";
import { createPortal } from "react-dom";

// =============================================================================
// BUILDCORE SOLUTIONS — Tooltip
// WAI-ARIA tooltip pattern. Non-interactive content (pointer-events-none).
// Hover (with delay) or focus (instant) triggers. Escape dismisses.
// Auto-flips placement to stay within the viewport.
// Palette: black surface + white text. No purple.
// Border/arrow use black — not a brand colour introduction.
// z-[75] — above Modal (70), below toasts (80).
// =============================================================================

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  placement?: TooltipPlacement;
  /** Hover delay in ms. Focus shows instantly regardless. Default 400. */
  delay?: number;
  disabled?: boolean;
  showArrow?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  id?: string;
}

const OFFSET = 8;
const VIEWPORT_PADDING = 8;

export function Tooltip({
  content,
  children,
  placement = "top",
  delay = 400,
  disabled = false,
  showArrow = true,
  open: controlledOpen,
  onOpenChange,
  className = "",
  id: providedId,
}: TooltipProps) {
  const [mounted, setMounted] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = isControlled ? controlledOpen : internalOpen;

  const triggerRef = React.useRef<HTMLElement>(null);
  const tooltipRef = React.useRef<HTMLDivElement>(null);
  const showTimerRef = React.useRef<number | null>(null);
  const generatedId = React.useId();
  const tooltipId = providedId ?? generatedId;

  const [positioned, setPositioned] = React.useState(false);
  const [position, setPosition] = React.useState<{
    top: number;
    left: number;
    actual: TooltipPlacement;
  }>({ top: 0, left: 0, actual: placement });

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const clearShowTimer = React.useCallback(() => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    setMounted(true);
    return () => clearShowTimer();
  }, [clearShowTimer]);

  React.useEffect(() => {
    if (!open) setPositioned(false);
  }, [open]);

  // Measure and position with viewport-aware placement flip.
  React.useLayoutEffect(() => {
    if (!open || !mounted) return;
    const trigger = triggerRef.current;
    const tip = tooltipRef.current;
    if (!trigger || !tip) return;

    const update = () => {
      const tr = trigger.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const fits: Record<TooltipPlacement, boolean> = {
        top: tr.top - tipRect.height - OFFSET >= VIEWPORT_PADDING,
        bottom: tr.bottom + tipRect.height + OFFSET <= vh - VIEWPORT_PADDING,
        left: tr.left - tipRect.width - OFFSET >= VIEWPORT_PADDING,
        right: tr.right + tipRect.width + OFFSET <= vw - VIEWPORT_PADDING,
      };

      let actual: TooltipPlacement = placement;
      if (!fits[placement]) {
        const opposite: Record<TooltipPlacement, TooltipPlacement> = {
          top: "bottom",
          bottom: "top",
          left: "right",
          right: "left",
        };
        if (fits[opposite[placement]]) {
          actual = opposite[placement];
        } else {
          const spaces: Record<TooltipPlacement, number> = {
            top: tr.top,
            bottom: vh - tr.bottom,
            left: tr.left,
            right: vw - tr.right,
          };
          actual = (Object.keys(spaces) as TooltipPlacement[]).reduce((a, b) =>
            spaces[a] >= spaces[b] ? a : b
          );
        }
      }

      let top = 0;
      let left = 0;
      switch (actual) {
        case "top":
          top = tr.top - tipRect.height - OFFSET;
          left = tr.left + tr.width / 2 - tipRect.width / 2;
          break;
        case "bottom":
          top = tr.bottom + OFFSET;
          left = tr.left + tr.width / 2 - tipRect.width / 2;
          break;
        case "left":
          top = tr.top + tr.height / 2 - tipRect.height / 2;
          left = tr.left - tipRect.width - OFFSET;
          break;
        case "right":
          top = tr.top + tr.height / 2 - tipRect.height / 2;
          left = tr.right + OFFSET;
          break;
      }

      top = Math.max(
        VIEWPORT_PADDING,
        Math.min(top, vh - tipRect.height - VIEWPORT_PADDING)
      );
      left = Math.max(
        VIEWPORT_PADDING,
        Math.min(left, vw - tipRect.width - VIEWPORT_PADDING)
      );

      setPosition({ top, left, actual });
      setPositioned(true);
    };

    update();
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [open, mounted, placement]);

  // Escape dismisses (WCAG 1.4.13).
  React.useEffect(() => {
    if (!open) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        clearShowTimer();
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [open, setOpen, clearShowTimer]);

  const handleTriggerEnter = () => {
    if (disabled || isControlled) return;
    clearShowTimer();
    if (delay <= 0) {
      setOpen(true);
    } else {
      showTimerRef.current = window.setTimeout(() => setOpen(true), delay);
    }
  };

  const handleTriggerLeave = () => {
    if (isControlled) return;
    clearShowTimer();
    setOpen(false);
  };

  const handleTriggerFocus = () => {
    if (disabled || isControlled) return;
    clearShowTimer();
    setOpen(true);
  };

  const handleTriggerBlur = () => {
    if (isControlled) return;
    clearShowTimer();
    setOpen(false);
  };

  const childProps = React.isValidElement(children)
    ? (children.props as Record<string, unknown>)
    : {};

  const enhancedTrigger = React.isValidElement(children)
    ? React.cloneElement(
        children as React.ReactElement<Record<string, unknown>>,
        {
          ref: triggerRef as React.Ref<HTMLElement>,
          "aria-describedby": open ? tooltipId : undefined,
          onMouseEnter: (e: React.MouseEvent) => {
            handleTriggerEnter();
            (childProps.onMouseEnter as ((e: React.MouseEvent) => void) | undefined)?.(e);
          },
          onMouseLeave: (e: React.MouseEvent) => {
            handleTriggerLeave();
            (childProps.onMouseLeave as ((e: React.MouseEvent) => void) | undefined)?.(e);
          },
          onFocus: (e: React.FocusEvent) => {
            handleTriggerFocus();
            (childProps.onFocus as ((e: React.FocusEvent) => void) | undefined)?.(e);
          },
          onBlur: (e: React.FocusEvent) => {
            handleTriggerBlur();
            (childProps.onBlur as ((e: React.FocusEvent) => void) | undefined)?.(e);
          },
        }
      )
    : children;

  const arrowStyle: React.CSSProperties = (() => {
    const base: React.CSSProperties = {
      position: "absolute",
      width: 8,
      height: 8,
      backgroundColor: "#171717",
      transform: "rotate(45deg)",
    };
    switch (position.actual) {
      case "top":
        return { ...base, bottom: -4, left: "50%", marginLeft: -4 };
      case "bottom":
        return { ...base, top: -4, left: "50%", marginLeft: -4 };
      case "left":
        return { ...base, right: -4, top: "50%", marginTop: -4 };
      case "right":
        return { ...base, left: -4, top: "50%", marginTop: -4 };
    }
  })();

  return (
    <>
      {enhancedTrigger}
      {mounted &&
        open &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              visibility: positioned ? "visible" : "hidden",
            }}
            className={[
              "pointer-events-none z-[75] max-w-[280px] rounded-[4px] bg-black px-2.5 py-1.5 text-[12px] leading-snug text-white shadow-[0_4px_12px_rgba(23,23,23,0.08)]",
              "transition-opacity duration-150 motion-reduce:transition-none",
              positioned ? "opacity-100" : "opacity-0",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {content}
            {showArrow && <span aria-hidden="true" style={arrowStyle} />}
          </div>,
          document.body
        )}
    </>
  );
}