"use client";

import React from "react";
import { Modal } from "./Modal";

type ConfirmVariant = "default" | "destructive" | "warning";

type ConfirmDialogProps = {
  /** Controls visibility (required) */
  open: boolean;
  /** Dialog title */
  title: string;
  /** Explains what will happen if confirmed */
  description?: string;
  /** Visual variant of the confirm button */
  variant?: ConfirmVariant;
  /** Label for the confirm button */
  confirmLabel?: string;
  /** Label for the cancel button */
  cancelLabel?: string;
  /** Callback fired when the user clicks Confirm */
  onConfirm: () => void;
  /** Callback fired when the user cancels (or closes) */
  onCancel: () => void;
  /** Shows a spinner and disables both buttons */
  isLoading?: boolean;
  /** Optional icon rendered above the title */
  icon?: React.ReactNode;
  /** Prevent closing via Escape */
  closeOnEscape?: boolean;
  /** Prevent closing via backdrop click */
  closeOnBackdropClick?: boolean;
};

export function ConfirmDialog({
  open,
  title,
  description,
  variant = "default",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  isLoading = false,
  icon,
  closeOnEscape = true,
  closeOnBackdropClick = true,
}: ConfirmDialogProps) {
  // Prevent dismissal while an operation is in flight
  const handleCancel = () => {
    if (isLoading) return;
    onCancel();
  };

  // --- Variant Styling for Confirm Button ---
  const confirmButtonStyles: Record<ConfirmVariant, string> = {
    default: "bg-[#0866FF] text-white hover:bg-blue-600 focus-visible:ring-[#0866FF]",
    destructive: "bg-[#D92D20] text-white hover:bg-red-700 focus-visible:ring-[#D92D20]",
    warning: "bg-[#E6A23C] text-white hover:bg-amber-600 focus-visible:ring-[#E6A23C]",
  };

  // --- Variant Styling for Icon Container ---
  const iconContainerStyles: Record<ConfirmVariant, string> = {
    default: "bg-[#0866FF]/10 text-[#0866FF]",
    destructive: "bg-[#D92D20]/10 text-[#D92D20]",
    warning: "bg-[#E6A23C]/10 text-[#E6A23C]",
  };

  return (
    <Modal
      open={open}
      onClose={handleCancel}
      title={title}
      description={description}
      closeOnEscape={closeOnEscape && !isLoading}
      closeOnBackdrop={closeOnBackdropClick && !isLoading}
      showCloseButton={false}
      size="sm"
    >
      <div className="p-6">
        {/* Icon */}
        {icon && (
          <div
            className={`mx-auto flex items-center justify-center w-12 h-12 rounded-full mb-4 ${iconContainerStyles[variant]}`}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}

        {/* Title */}
        <h2
          className={`text-lg font-semibold text-[#171717] text-center ${!icon ? "mt-2" : ""}`}
        >
          {title}
        </h2>

        {/* Description */}
        {description && (
          <p className="text-sm text-[#65676B] text-center mt-2 leading-relaxed">
            {description}
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 mt-8">
          <button
            type="button"
            onClick={handleCancel}
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 text-sm font-semibold text-[#171717] bg-[#F2F4F7] rounded-md hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 px-4 py-2.5 text-sm font-semibold rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 ${confirmButtonStyles[variant]}`}
          >
            {isLoading ? (
              <>
                <svg
                  className="w-4 h-4 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Processing...
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}