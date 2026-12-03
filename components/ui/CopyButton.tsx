"use client";

import React, { useState, useRef, useEffect, useId } from "react";

// --- Types ---
type CopyState = "idle" | "copied" | "error";
type DisplayVariant = "icon" | "text" | "both";
type CopyButtonSize = "sm" | "md" | "lg";

type CopyButtonProps = {
  /** The text to copy to the clipboard */
  value: string;
  /** Display variant */
  variant?: DisplayVariant;
  /** Size of the button */
  size?: CopyButtonSize;
  /** Accessible label (default: "Copy to clipboard") */
  label?: string;
  /** Custom success message shown briefly */
  successLabel?: string;
  /** Custom error message shown briefly */
  errorLabel?: string;
  /** Hide the label text (icon only) */
  iconOnly?: boolean;
  /** Disable the button */
  disabled?: boolean;
  /** Duration in ms to show feedback (default: 2000) */
  feedbackDuration?: number;
  /** Callback fired on successful copy */
  onCopy?: (value: string) => void;
  /** Callback fired on failed copy */
  onCopyError?: (error: Error) => void;
  /** Custom CSS classes */
  className?: string;
};

// --- Icons ---
const CopyIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
  </svg>
);

const CheckIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

const ErrorIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
);

// --- Utility: Clipboard with fallback ---
const copyToClipboard = async (text: string): Promise<void> => {
  // Try modern API first (requires HTTPS or localhost)
  if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback for older browsers or non-secure contexts
  if (typeof document !== "undefined") {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    
    try {
      const success = document.execCommand("copy");
      if (!success) throw new Error("execCommand copy failed");
    } finally {
      document.body.removeChild(textarea);
    }
    return;
  }

  throw new Error("Clipboard API not available");
};

export function CopyButton({
  value,
  variant = "icon",
  size = "md",
  label = "Copy to clipboard",
  successLabel = "Copied!",
  errorLabel = "Failed",
  iconOnly,
  disabled = false,
  feedbackDuration = 2000,
  onCopy,
  onCopyError,
  className = "",
}: CopyButtonProps) {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const uniqueId = useId();

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const resetState = (delay: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopyState("idle");
    }, delay);
  };

  const handleCopy = async () => {
    if (disabled) return;

    // Clear any previous state
    if (timerRef.current) clearTimeout(timerRef.current);

    try {
      await copyToClipboard(value);
      setCopyState("copied");
      onCopy?.(value);
      resetState(feedbackDuration);
    } catch (err) {
      setCopyState("error");
      onCopyError?.(err instanceof Error ? err : new Error("Copy failed"));
      resetState(feedbackDuration);
    }
  };

  // --- Size Config ---
  const sizeConfig = {
    sm: { button: "h-7 px-2 text-xs gap-1.5", icon: "w-3 h-3" },
    md: { button: "h-8 px-2.5 text-xs gap-1.5", icon: "w-4 h-4" },
    lg: { button: "h-10 px-3 text-sm gap-2", icon: "w-4 h-4" },
  };
  const currentSize = sizeConfig[size];

  // --- State Styling ---
  const stateStyles = {
    idle: "bg-white border-[#E4E6EB] text-[#171717] hover:bg-[#F2F4F7]",
    copied: "bg-[#16A36A]/10 border-[#16A36A]/30 text-[#16A36A]",
    error: "bg-[#D92D20]/10 border-[#D92D20]/30 text-[#D92D20]",
  };
  const currentState = stateStyles[copyState];

  // --- Display content ---
  const displayLabel = 
    copyState === "copied" ? successLabel : 
    copyState === "error" ? errorLabel : 
    "Copy";

  const showText = !iconOnly && (variant === "text" || variant === "both");
  const showIcon = variant === "icon" || variant === "both" || (variant === "text" && !iconOnly);

  const effectiveLabel = 
    copyState === "copied" ? "Copied to clipboard" : 
    copyState === "error" ? "Copy failed" : 
    label;

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      aria-label={effectiveLabel}
      className={`inline-flex items-center justify-center rounded-md border font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 shrink-0
        ${currentSize.button}
        ${currentState}
        ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
        ${className}
      `}
    >
      {showIcon && (
        <span className={currentSize.icon}>
          {copyState === "copied" ? <CheckIcon /> : copyState === "error" ? <ErrorIcon /> : <CopyIcon />}
        </span>
      )}
      {showText && (
        <span className="whitespace-nowrap">
          {copyState === "idle" ? displayLabel : displayLabel}
        </span>
      )}
      {/* Live region for screen readers */}
      <span className="sr-only" aria-live="polite">
        {copyState === "copied" ? "Copied to clipboard" : copyState === "error" ? "Failed to copy" : ""}
      </span>
    </button>
  );
}