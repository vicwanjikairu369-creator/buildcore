"use client";

import React, { useEffect, useRef, useId } from "react";
import { createPortal } from "react-dom";

type DrawerPlacement = "left" | "right" | "top" | "bottom";
type DrawerSize = "sm" | "md" | "lg" | "full";

type DrawerProps = {
  /** Controls visibility */
  open: boolean;
  /** Callback when the drawer requests to close */
  onClose: () => void;
  /** Where the drawer slides from */
  placement?: DrawerPlacement;
  /** Size of the drawer */
  size?: DrawerSize;
  /** Optional title */
  title?: string;
  /** Optional description below title */
  description?: string;
  /** Main content */
  children: React.ReactNode;
  /** Optional footer content (e.g., action buttons) */
  footer?: React.ReactNode;
  /** Show the X close button */
  showCloseButton?: boolean;
  /** Close when clicking the backdrop */
  closeOnBackdropClick?: boolean;
  /** Close when pressing Escape */
  closeOnEscape?: boolean;
  /** Custom CSS classes for the panel */
  className?: string;
};

export function Drawer({
  open,
  onClose,
  placement = "right",
  size = "md",
  title,
  description,
  children,
  footer,
  showCloseButton = true,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  className = "",
}: DrawerProps) {
  const [mounted, setMounted] = React.useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();

  // Ensure we only render portal on client to avoid hydration errors
  useEffect(() => {
    setMounted(true);
  }, []);

  // --- Scroll Lock & Focus Management ---
  useEffect(() => {
    if (!open) return;

    // Save current focus & scroll
    const previousFocus = document.activeElement as HTMLElement;
    const originalOverflow = document.body.style.overflow;
    
    // Lock scroll
    document.body.style.overflow = "hidden";

    // Focus the drawer
    setTimeout(() => drawerRef.current?.focus(), 50);

    // Handle Escape & Focus Trap
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && closeOnEscape) {
        onClose();
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusableElements = drawerRef.current.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement?.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement?.focus();
          }
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      previousFocus?.focus();
    };
  }, [open, onClose, closeOnEscape]);

  if (!mounted || !open) return null;

  // --- Styles ---
  const sizeStyles: Record<DrawerPlacement, Record<DrawerSize, string>> = {
    left: { sm: "w-64", md: "w-80", lg: "w-96", full: "w-full" },
    right: { sm: "w-64", md: "w-80", lg: "w-96", full: "w-full" },
    top: { sm: "h-1/4", md: "h-1/3", lg: "h-1/2", full: "h-full" },
    bottom: { sm: "h-1/4", md: "h-1/3", lg: "h-1/2", full: "h-full" },
  };

  const placementStyles: Record<DrawerPlacement, string> = {
    left: "inset-y-0 left-0 h-full",
    right: "inset-y-0 right-0 h-full",
    top: "inset-x-0 top-0 w-full",
    bottom: "inset-x-0 bottom-0 w-full",
  };

  const enterStyles: Record<DrawerPlacement, string> = {
    left: "animate-in slide-in-from-left",
    right: "animate-in slide-in-from-right",
    top: "animate-in slide-in-from-top",
    bottom: "animate-in slide-in-from-bottom",
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#171717]/40 backdrop-blur-sm transition-opacity motion-reduce:transition-none animate-in fade-in"
        onClick={() => closeOnBackdropClick && onClose()}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? `${uniqueId}-title` : undefined}
        aria-describedby={description ? `${uniqueId}-desc` : undefined}
        tabIndex={-1}
        className={`fixed bg-white shadow-2xl flex flex-col outline-none 
          ${placementStyles[placement]} 
          ${sizeStyles[placement][size]} 
          ${enterStyles[placement]} 
          ${placement === "bottom" ? "rounded-t-2xl" : ""}
          ${placement === "top" ? "rounded-b-2xl" : ""}
          ${className}`}
      >
        {/* Header */}
        {(title || showCloseButton) && (
          <div className="flex items-start justify-between p-4 md:p-6 border-b border-[#E4E6EB] shrink-0">
            <div>
              {title && (
                <h2 id={`${uniqueId}-title`} className="text-lg font-semibold text-[#171717]">
                  {title}
                </h2>
              )}
              {description && (
                <p id={`${uniqueId}-desc`} className="text-sm text-[#65676B] mt-1">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <button
                onClick={onClose}
                aria-label="Close drawer"
                className="p-2 text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 text-[#171717]">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="p-4 md:p-6 border-t border-[#E4E6EB] shrink-0 bg-[#F2F4F7]/50">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}