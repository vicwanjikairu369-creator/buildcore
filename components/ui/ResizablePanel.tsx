"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useId,
} from "react";

// --- Types ---
type Orientation = "horizontal" | "vertical";

type ResizablePanelProps = {
  /** First panel content */
  primary: React.ReactNode;
  /** Second panel content */
  secondary: React.ReactNode;
  /** Split direction */
  orientation?: Orientation;
  /** Initial primary panel size (percentage 0-100) */
  initialPrimaryPercent?: number;
  /** Min primary panel size (percentage 0-100) */
  minPrimaryPercent?: number;
  /** Max primary panel size (percentage 0-100) */
  maxPrimaryPercent?: number;
  /** Accessible label for the splitter */
  ariaLabel?: string;
  /** Custom class for wrapper */
  className?: string;
};

// --- Constants ---
const SPLITTER_THICKNESS = 4; // px
const KEYBOARD_STEP = 2; // percentage per arrow key press

export function ResizablePanel({
  primary,
  secondary,
  orientation = "horizontal",
  initialPrimaryPercent = 50,
  minPrimaryPercent = 15,
  maxPrimaryPercent = 85,
  ariaLabel,
  className = "",
}: ResizablePanelProps) {
  const uniqueId = useId();

  // --- Validate and clamp initial size ---
  const clampedInitial = Math.max(
    minPrimaryPercent,
    Math.min(maxPrimaryPercent, initialPrimaryPercent)
  );

  const [percent, setPercent] = useState(clampedInitial);
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const splitterRef = useRef<HTMLDivElement>(null);

  const isHorizontal = orientation === "horizontal";

  // --- Clamp helper ---
  const clamp = useCallback(
    (val: number) => Math.max(minPrimaryPercent, Math.min(maxPrimaryPercent, val)),
    [minPrimaryPercent, maxPrimaryPercent]
  );

  // --- Pointer drag handler ---
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Only handle primary button / touch / pen
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      setIsDragging(true);
      // Capture the pointer so we keep receiving events even if we leave the handle
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    []
  );

  // Attach move/up listeners to window during drag
  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const newPercent = isHorizontal
        ? ((e.clientX - rect.left) / rect.width) * 100
        : ((e.clientY - rect.top) / rect.height) * 100;
      setPercent(clamp(newPercent));
    };

    const handlePointerUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    // Prevent text selection while dragging
    const originalUserSelect = document.body.style.userSelect;
    const originalCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = isHorizontal ? "col-resize" : "row-resize";

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      document.body.style.userSelect = originalUserSelect;
      document.body.style.cursor = originalCursor;
    };
  }, [isDragging, isHorizontal, clamp]);

  // --- Keyboard handler ---
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const decreaseKey = isHorizontal ? "ArrowLeft" : "ArrowUp";
      const increaseKey = isHorizontal ? "ArrowRight" : "ArrowDown";

      if (e.key === decreaseKey) {
        e.preventDefault();
        setPercent((p) => clamp(p - KEYBOARD_STEP));
      } else if (e.key === increaseKey) {
        e.preventDefault();
        setPercent((p) => clamp(p + KEYBOARD_STEP));
      } else if (e.key === "Home") {
        e.preventDefault();
        setPercent(minPrimaryPercent);
      } else if (e.key === "End") {
        e.preventDefault();
        setPercent(maxPrimaryPercent);
      }
    },
    [isHorizontal, clamp, minPrimaryPercent, maxPrimaryPercent]
  );

  // --- Compute style for panels ---
  const primaryStyle: React.CSSProperties = isHorizontal
    ? { width: `${percent}%`, flexShrink: 0 }
    : { height: `${percent}%`, flexShrink: 0 };

  const secondaryStyle: React.CSSProperties = { flex: 1, minWidth: 0, minHeight: 0 };

  const cursor = isHorizontal ? "col-resize" : "row-resize";
  const splitterSize = SPLITTER_THICKNESS;

  return (
    <div
      ref={containerRef}
      className={`w-full h-full ${className}`}
    >
      {/* --- Desktop / tablet split view --- */}
      <div
        className={`hidden md:flex w-full h-full ${isHorizontal ? "flex-row" : "flex-col"}`}
      >
        {/* Primary panel */}
        <div style={primaryStyle} className="overflow-auto min-w-0 min-h-0">
          {primary}
        </div>

        {/* Splitter */}
        <div
          ref={splitterRef}
          role="separator"
          aria-orientation={isHorizontal ? "vertical" : "horizontal"}
          aria-valuenow={Math.round(percent)}
          aria-valuemin={minPrimaryPercent}
          aria-valuemax={maxPrimaryPercent}
          aria-label={
            ariaLabel ||
            (isHorizontal ? "Resize panels horizontally" : "Resize panels vertically")
          }
          aria-controls={`${uniqueId}-primary ${uniqueId}-secondary`}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
          style={{
            [isHorizontal ? "width" : "height"]: `${splitterSize}px`,
            cursor,
          }}
          className={`relative shrink-0 bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:bg-[#0866FF] ${
            isDragging ? "bg-[#0866FF]" : "hover:bg-[#0866FF]"
          }`}
        >
          {/* Grab handle (visual affordance) */}
          <div
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center ${
              isHorizontal ? "h-8 w-1" : "w-8 h-1"
            }`}
            aria-hidden="true"
          >
            <div
              className={`bg-white/80 rounded-full ${
                isHorizontal ? "w-0.5 h-5" : "h-0.5 w-5"
              }`}
            />
          </div>

          {/* Expanded hit area for easier grabbing */}
          <div
            className={`absolute inset-0 ${
              isHorizontal ? "-inset-x-2" : "-inset-y-2"
            }`}
            style={{ cursor }}
            aria-hidden="true"
          />
        </div>

        {/* Secondary panel */}
        <div
          id={`${uniqueId}-secondary`}
          style={secondaryStyle}
          className="overflow-auto"
        >
          {secondary}
        </div>
      </div>

      {/* --- Mobile stacked view --- */}
      <div className="md:hidden flex flex-col w-full h-full overflow-auto">
        <div className="w-full shrink-0">{primary}</div>
        <div className="w-full h-px bg-[#E4E6EB] shrink-0" aria-hidden="true" />
        <div className="w-full flex-1">{secondary}</div>
      </div>

      {/* IDs for a11y (hidden but referenced) */}
      <div id={`${uniqueId}-primary`} className="hidden" aria-hidden="true" />
    </div>
  );
}