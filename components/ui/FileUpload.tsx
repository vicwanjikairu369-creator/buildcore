"use client";

import React, { useState, useRef, useId, useEffect, useCallback } from "react";

// --- Types ---
export type FileUploadStatus = "idle" | "selected" | "uploading" | "success" | "error";

export type UploadedFile = {
  id: string;
  file: File;
  previewUrl?: string;
  status: FileUploadStatus;
  progress?: number;
  error?: string;
};

type FileUploadProps = {
  /** Comma-separated extensions or MIME types (e.g., "image/*,.pdf") */
  accept?: string;
  /** Max file size in bytes (default: 5MB) */
  maxSize?: number;
  /** Max number of files (default: 1) */
  maxFiles?: number;
  /** Allow multiple files */
  multiple?: boolean;
  /** Label for the upload zone */
  label?: string;
  /** Description/helper text */
  description?: string;
  /** External error message */
  error?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Callback fired whenever files change (add, remove, clear) */
  onFilesChange?: (files: File[]) => void;
  /** Custom CSS classes */
  className?: string;
};

// --- Helpers ---
const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const generateId = () => Math.random().toString(36).substring(2, 9);

const validateFile = (
  file: File,
  accept?: string,
  maxSize?: number
): string | null => {
  if (maxSize && file.size > maxSize) {
    return `"${file.name}" exceeds the maximum size of ${formatBytes(maxSize)}.`;
  }
  if (accept) {
    const acceptList = accept.split(",").map((a) => a.trim().toLowerCase());
    const fileName = file.name.toLowerCase();
    const fileType = file.type.toLowerCase();
    const isAccepted = acceptList.some((rule) => {
      if (rule.startsWith(".")) return fileName.endsWith(rule);
      if (rule.endsWith("/*")) return fileType.startsWith(rule.replace("/*", "/"));
      return fileType === rule;
    });
    if (!isAccepted) {
      return `"${file.name}" is not an accepted file type.`;
    }
  }
  return null;
};

const isImage = (file: File) => file.type.startsWith("image/");

export function FileUpload({
  accept,
  maxSize = 5 * 1024 * 1024, // 5MB
  maxFiles = 1,
  multiple = false,
  label,
  description,
  error,
  disabled = false,
  onFilesChange,
  className = "",
}: FileUploadProps) {
  const [selectedFiles, setSelectedFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const uniqueId = useId();
  const dragCounter = useRef(0);

  const displayError = error || localError;

  // --- Cleanup object URLs on unmount ---
  useEffect(() => {
    return () => {
      selectedFiles.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Emit parent changes ---
  const notifyParent = useCallback(
    (files: UploadedFile[]) => {
      onFilesChange?.(files.map((f) => f.file));
    },
    [onFilesChange]
  );

  // --- Add Files ---
  const addFiles = useCallback(
    (incoming: File[]) => {
      if (disabled) return;
      setLocalError(null);

      const currentCount = selectedFiles.length;
      const remainingSlots = maxFiles - currentCount;
      
      if (remainingSlots <= 0) {
        setLocalError(`Maximum of ${maxFiles} file(s) allowed.`);
        return;
      }

      const toProcess = incoming.slice(0, remainingSlots);
      if (incoming.length > remainingSlots) {
        setLocalError(`Only ${remainingSlots} more file(s) can be added.`);
      }

      const newFiles: UploadedFile[] = [];
      const errors: string[] = [];

      // Duplicate detection (by name + size)
      const existingKeys = new Set(
        selectedFiles.map((f) => `${f.file.name}-${f.file.size}`)
      );

      for (const file of toProcess) {
        const key = `${file.name}-${file.size}`;
        if (existingKeys.has(key)) {
          errors.push(`"${file.name}" is already selected.`);
          continue;
        }

        const validationError = validateFile(file, accept, maxSize);
        if (validationError) {
          errors.push(validationError);
          continue;
        }

        newFiles.push({
          id: generateId(),
          file,
          previewUrl: isImage(file) ? URL.createObjectURL(file) : undefined,
          status: "selected",
        });
        existingKeys.add(key);
      }

      if (errors.length > 0) setLocalError(errors[0] ?? "Invalid file.");

      if (newFiles.length > 0) {
        const updated = [...selectedFiles, ...newFiles];
        setSelectedFiles(updated);
        notifyParent(updated);
      }
    },
    [selectedFiles, maxFiles, accept, maxSize, disabled, notifyParent]
  );

  // --- Remove File ---
  const removeFile = (id: string) => {
    if (disabled) return;
    const fileToRemove = selectedFiles.find((f) => f.id === id);
    if (fileToRemove?.previewUrl) URL.revokeObjectURL(fileToRemove.previewUrl);
    
    const updated = selectedFiles.filter((f) => f.id !== id);
    setSelectedFiles(updated);
    setLocalError(null);
    notifyParent(updated);
  };

  const clearAll = () => {
    if (disabled) return;
    selectedFiles.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    setSelectedFiles([]);
    setLocalError(null);
    notifyParent([]);
  };

  // --- Drag & Drop ---
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragCounter.current += 1;
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);
    if (disabled) return;

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) addFiles(files);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) addFiles(files);
    // Reset input so the same file can be re-selected
    e.target.value = "";
  };

  // --- Render ---
  const canAddMore = selectedFiles.length < maxFiles;
  const showDropzone = canAddMore && !disabled;

  return (
    <div className={`w-full ${className}`}>
      {/* Label */}
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Hidden Native Input */}
      <input
        ref={inputRef}
        id={uniqueId}
        type="file"
        accept={accept}
        multiple={multiple || maxFiles > 1}
        disabled={disabled}
        onChange={handleInputChange}
        className="sr-only"
        aria-describedby={displayError ? `${uniqueId}-error` : undefined}
      />

      {/* Dropzone */}
      {showDropzone && (
        <div
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Click to select files or drag and drop"
          className={`flex flex-col items-center justify-center w-full px-6 py-8 border-2 border-dashed rounded-lg cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2
            ${isDragging 
              ? "border-[#0866FF] bg-[#0866FF]/5" 
              : displayError 
              ? "border-[#D92D20] bg-[#D92D20]/5" 
              : "border-[#E4E6EB] bg-[#F2F4F7]/30 hover:border-[#65676B] hover:bg-[#F2F4F7]"
            }
          `}
        >
          <svg className={`w-8 h-8 mb-2 ${isDragging ? "text-[#0866FF]" : "text-[#65676B]"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-sm font-medium text-[#171717] text-center">
            {isDragging ? "Drop files here" : "Click to upload or drag and drop"}
          </p>
          <p className="text-xs text-[#65676B] mt-1 text-center">
            {accept ? `Accepted: ${accept} · ` : ""}
            Max {formatBytes(maxSize)}
            {maxFiles > 1 ? ` · Up to ${maxFiles} files` : ""}
          </p>
        </div>
      )}

      {/* Error Message */}
      {displayError && (
        <p id={`${uniqueId}-error`} className="mt-2 text-xs text-[#D92D20]" role="alert">
          {displayError}
        </p>
      )}

      {/* Selected Files List */}
      {selectedFiles.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#65676B] uppercase tracking-wider">
              Selected ({selectedFiles.length})
            </p>
            {!disabled && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-medium text-[#D92D20] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
              >
                Clear all
              </button>
            )}
          </div>
          
          {selectedFiles.map((file) => (
            <div
              key={file.id}
              className="flex items-center gap-3 p-2 bg-white border border-[#E4E6EB] rounded-md"
            >
              {/* Preview / Icon */}
              {file.previewUrl ? (
                <img
                  src={file.previewUrl}
                  alt={file.file.name}
                  className="w-10 h-10 object-cover rounded shrink-0"
                />
              ) : (
                <div className="w-10 h-10 flex items-center justify-center bg-[#F2F4F7] rounded shrink-0 text-[#65676B]">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#171717] truncate">{file.file.name}</p>
                <p className="text-xs text-[#65676B]">{formatBytes(file.file.size)}</p>
              </div>

              {/* Remove */}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeFile(file.id)}
                  aria-label={`Remove ${file.file.name}`}
                  className="p-1.5 text-[#65676B] hover:text-[#D92D20] hover:bg-[#F2F4F7] rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}