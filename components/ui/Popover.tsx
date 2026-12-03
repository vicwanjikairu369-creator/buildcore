"use client";

import React, { useState, useRef, useEffect, useId } from "react";

type PopoverPlacement = "top" | "bottom" | "left" | "right";

type PopoverProps = {
  /** The element that triggers the popover */
  trigger: React.ReactNode;
  /** The content inside the popover */
  children: React.ReactNode;
  /** Optional title */
  title?: string;
  /** Optional description below the title */
  description?: string;
  /** Placement relative to the trigger */
  placement?: PopoverPlacement;
  /** Controlled open state */
  open?: boolean;
  /** Uncontrolled default open state */
  defaultOpen?: boolean;
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void;
  /** Close when clicking outside */
  closeOnOutsideClick?: boolean;
  /** Close when pressing Escape */
  closeOnEscape?: boolean;
  /** Show a small arrow pointing to the trigger */
  showArrow?: boolean;
  /** Show a close button inside the popover */
  showCloseButton?: boolean;
  /** Custom width class (e.g., "w-72", "w-96") */
  widthClass?: string;
  /** Custom CSS classes for the panel */
  className?: string;
};

export function Popover({
  trigger,
  children,
  title,
  description,
  placement = "bottom",
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  closeOnOutsideClick = true,
  closeOnEscape = true,
  showArrow = true,
  showCloseButton = false,
  widthClass = "w-72",
  className = "",
}: PopoverProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const containerRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();
  
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const setOpen = (newOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(newOpen);
    }
    onOpenChange?.(newOpen);
  };

  const toggle = () => setOpen(!isOpen);
  const close = () => setOpen(false);

  // Handle Outside Click & Escape Key
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (
        closeOnOutsideClick &&
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        close();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (closeOnEscape && e.key === "Escape") {
        close();
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeOnOutsideClick, closeOnEscape]);

  // --- Positioning Styles ---
  const placementStyles: Record<PopoverPlacement, string> = {
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  const arrowStyles: Record<PopoverPlacement, string> = {
    bottom: "bottom-full left-1/2 -translate-x-1/2 border-b-white border-t-transparent border-l-transparent border-r-transparent mb-[-5px]",
    top: "top-full left-1/2 -translate-x-1/2 border-t-white border-b-transparent border-l-transparent border-r-transparent mt-[-5px]",
    left: "left-full top-1/2 -translate-y-1/2 border-l-white border-r-transparent border-t-transparent border-b-transparent ml-[-5px]",
    right: "right-full top-1/2 -translate-y-1/2 border-r-white border-l-transparent border-t-transparent border-b-transparent mr-[-5px]",
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      {/* Trigger Wrapper */}
      <div 
        onClick={toggle} 
        aria-expanded={isOpen} 
        aria-controls={`popover-${uniqueId}`}
        aria-haspopup="dialog"
        className="cursor-pointer"
      >
        {trigger}
      </div>

      {/* Popover Panel */}
      {isOpen && (
        <div
          id={`popover-${uniqueId}`}
          role="dialog"
          aria-label={title || "Popover"}
          className={`absolute z-50 ${placementStyles[placement]} ${widthClass} max-w-[calc(100vw-2rem)] bg-white border border-[#E4E6EB] rounded-xl shadow-lg p-4 transition-all duration-200 motion-reduce:transition-none ${className}`}
        >
          {/* Arrow Indicator */}
          {showArrow && (
            <div
              className={`absolute w-0 h-0 border-4 border-solid ${arrowStyles[placement]}`}
              aria-hidden="true"
            />
          )}

          {/* Header */}
          {(title || showCloseButton) && (
            <div className="flex items-start justify-between mb-2">
              <div>
                {title && <h4 className="text-sm font-semibold text-[#171717]">{title}</h4>}
                {description && <p className="text-xs text-[#65676B] mt-0.5">{description}</p>}
              </div>
              {showCloseButton && (
                <button
                  onClick={close}
                  aria-label="Close popover"
                  className="text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] p-1 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          )}

          {/* Content */}
          <div className="text-sm text-[#171717]">{children}</div>
        </div>
      )}
    </div>
  );
}