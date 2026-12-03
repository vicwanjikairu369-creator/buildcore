"use client";

import React, { useEffect, useRef } from "react";

type ToastVariant = "success" | "error" | "warning" | "info";

type ToastProps = {
  /** Controls visibility. Parent component should manage this state. */
  visible: boolean;
  /** Callback fired when the toast should close (manual or auto) */
  onClose: () => void;
  /** The main message of the toast */
  message: React.ReactNode;
  /** Optional bold title */
  title?: string;
  /** Semantic type of the toast */
  variant?: ToastVariant;
  /** Duration in ms before auto-dismissing. Set to 0 to disable. */
  duration?: number;
  /** Optional custom icon */
  icon?: React.ReactNode;
  /** Optional action button */
  action?: {
    label: string;
    onClick: () => void;
  };
  /** Custom CSS classes */
  className?: string;
};

export function Toast({
  visible,
  onClose,
  message,
  title,
  variant = "info",
  duration = 5000,
  icon,
  action,
  className = "",
}: ToastProps) {
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Handle auto-dismiss
  useEffect(() => {
    if (visible && duration > 0) {
      timerRef.current = setTimeout(() => {
        onClose();
      }, duration);
    }

    // Cleanup timer on unmount or if visible/duration changes
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [visible, duration, onClose]);

  // Pause timer on hover (optional nice-to-have, but omitted for simplicity per strict bounds)
  
  if (!visible) return null;

  // --- Configuration Maps ---
  
  // Colors based on the strict BuildCore palette
  const variantStyles: Record<ToastVariant, { bg: string; border: string; iconColor: string }> = {
    success: {
      bg: "bg-white",
      border: "border-[#16A36A]", // Green
      iconColor: "text-[#16A36A]",
    },
    error: {
      bg: "bg-white",
      border: "border-[#D92D20]", // Danger Red (Assuming approved from prior context)
      iconColor: "text-[#D92D20]",
    },
    warning: {
      bg: "bg-white",
      border: "border-[#E6A23C]", // Amber
      iconColor: "text-[#E6A23C]",
    },
    info: {
      bg: "bg-white",
      border: "border-[#0866FF]", // Primary Blue
      iconColor: "text-[#0866FF]",
    },
  };

  const currentVariant = variantStyles[variant];

  // Screen reader role
  const role = variant === "error" ? "alert" : "status";
  const ariaLive = variant === "error" ? "assertive" : "polite";

  // Default Icons (SVGs) if none provided
  const defaultIcons = {
    success: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    ),
    error: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    warning: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    info: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  };

  const displayIcon = icon || defaultIcons[variant];

  return (
    <div
      role={role}
      aria-live={ariaLive}
      className={`fixed bottom-4 right-4 z-50 flex items-start gap-3 p-4 rounded-lg shadow-lg border-l-4 ${currentVariant.bg} ${currentVariant.border} max-w-sm w-full transition-all duration-300 motion-reduce:transition-none animate-in slide-in-from-bottom-5 ${className}`}
    >
      {/* Icon */}
      <div className={`shrink-0 mt-0.5 ${currentVariant.iconColor}`}>
        {displayIcon}
      </div>

      {/* Content */}
      <div className="flex-1 text-sm text-[#171717]">
        {title && <h4 className="font-semibold mb-1">{title}</h4>}
        <div className="text-[#65676B]">{message}</div>
        
        {action && (
          <button
            onClick={action.onClick}
            className="mt-3 font-semibold text-[#0866FF] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            {action.label}
          </button>
        )}
      </div>

      {/* Close Button */}
      <button
        onClick={onClose}
        aria-label="Close notification"
        className="shrink-0 p-1 text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}