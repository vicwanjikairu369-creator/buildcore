"use client";

import React, { useState, useRef, useId, useEffect } from "react";

type TagInputProps = {
  /** Controlled array of tags */
  value?: string[];
  /** Uncontrolled default tags */
  defaultValue?: string[];
  /** Callback fired when tags change */
  onChange?: (tags: string[]) => void;
  /** Label text */
  label?: string;
  /** Helper text below label */
  description?: string;
  /** Error message */
  error?: string;
  /** Required field indicator */
  required?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Maximum number of tags allowed */
  maxTags?: number;
  /** Maximum characters per tag */
  maxTagLength?: number;
  /** Disable the entire component */
  disabled?: boolean;
  /** Read-only mode (view tags, cannot edit) */
  readOnly?: boolean;
  /** Show an explicit "Add" button */
  showAddButton?: boolean;
  /** Custom CSS classes */
  className?: string;
};

export function TagInput({
  value: controlledValue,
  defaultValue = [],
  onChange,
  label,
  description,
  error,
  required = false,
  placeholder = "Type and press Enter...",
  maxTags,
  maxTagLength = 50,
  disabled = false,
  readOnly = false,
  showAddButton = false,
  className = "",
}: TagInputProps) {
  // --- State ---
  const [internalTags, setInternalTags] = useState<string[]>(defaultValue);
  const [inputValue, setInputValue] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const tags = isControlled ? controlledValue : internalTags;
  const isInteractionDisabled = disabled || readOnly;
  const isMaxReached = maxTags !== undefined && tags.length >= maxTags;

  // Combine external error and internal validation error
  const displayError = error || localError;

  // --- Handlers ---
  const addTags = (rawInput: string) => {
    if (isInteractionDisabled || isMaxReached) return;

    // Split by comma for multi-tag paste/entry
    const candidates = rawInput
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    if (candidates.length === 0) {
      setInputValue("");
      return;
    }

    const newTags = [...tags];
    let limitReached = false;

    for (const candidate of candidates) {
      if (maxTags && newTags.length >= maxTags) {
        limitReached = true;
        break;
      }

      // Prevent duplicates (case-insensitive)
      const isDuplicate = newTags.some(
        (t) => t.toLowerCase() === candidate.toLowerCase()
      );

      if (!isDuplicate) {
        // Enforce max length
        const trimmed = candidate.slice(0, maxTagLength);
        newTags.push(trimmed);
      }
    }

    if (limitReached) {
      setLocalError(`Maximum of ${maxTags} tags allowed.`);
    } else {
      setLocalError(null);
    }

    if (!isControlled) setInternalTags(newTags);
    onChange?.(newTags);
    setInputValue("");
  };

  const removeTag = (tagToRemove: string) => {
    if (isInteractionDisabled) return;
    const newTags = tags.filter((t) => t !== tagToRemove);
    
    if (!isControlled) setInternalTags(newTags);
    onChange?.(newTags);
    setLocalError(null);
    
    // Refocus input after removal
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isInteractionDisabled) return;

    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTags(inputValue);
    } else if (e.key === "Backspace" && inputValue === "" && tags.length > 0) {
      // Remove last tag on backspace if input is empty
      const lastTag = tags[tags.length - 1];
      if (lastTag) removeTag(lastTag);
    }
  };

  return (
    <div className={`w-full ${className}`}>
      {/* Label */}
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label} {required && <span className="text-[#D92D20]">*</span>}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Input Container */}
      <div
        onClick={() => {
          if (!isInteractionDisabled) inputRef.current?.focus();
        }}
        className={`flex flex-wrap items-center gap-1.5 w-full px-3 py-2 bg-white border rounded-md transition-colors min-h-[42px]
          ${disabled ? "bg-[#F2F4F7] cursor-not-allowed opacity-60 border-[#E4E6EB]" : ""}
          ${readOnly ? "bg-[#F2F4F7] border-[#E4E6EB]" : ""}
          ${!disabled && !readOnly && displayError ? "border-[#D92D20]" : ""}
          ${!disabled && !readOnly && !displayError ? "border-[#E4E6EB] focus-within:ring-2 focus-within:ring-[#0866FF] focus-within:border-[#0866FF]" : ""}
          ${!isInteractionDisabled ? "cursor-text" : ""}
        `}
      >
        {/* Tags List */}
        {tags.map((tag) => (
          <span
            key={tag}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium max-w-full
              ${readOnly ? "bg-white text-[#171717] border border-[#E4E6EB]" : "bg-[#F2F4F7] text-[#171717]"}
            `}
          >
            <span className="truncate">{tag}</span>
            {!isInteractionDisabled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeTag(tag);
                }}
                aria-label={`Remove ${tag}`}
                className="text-[#65676B] hover:text-[#171717] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded-sm shrink-0"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </span>
        ))}

        {/* Text Input */}
        {!readOnly && (
          <input
            ref={inputRef}
            id={uniqueId}
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (localError) setLocalError(null);
            }}
            onKeyDown={handleKeyDown}
            disabled={disabled || isMaxReached}
            placeholder={
              tags.length === 0
                ? placeholder
                : isMaxReached
                ? "Max tags reached"
                : ""
            }
            className="flex-1 min-w-[80px] bg-transparent border-none outline-none text-sm text-[#171717] placeholder-[#65676B] py-0.5"
            aria-invalid={!!displayError}
            aria-required={required}
            autoComplete="off"
          />
        )}

        {/* Add Button (Optional) */}
        {showAddButton && !readOnly && inputValue.trim() && !isMaxReached && !disabled && (
          <button
            type="button"
            onClick={() => addTags(inputValue)}
            className="shrink-0 px-2 py-1 text-xs font-semibold text-[#0866FF] bg-[#0866FF]/10 rounded hover:bg-[#0866FF]/20 transition-colors"
          >
            Add
          </button>
        )}
      </div>

      {/* Error Message */}
      {displayError && <p className="mt-1 text-xs text-[#D92D20]">{displayError}</p>}
      
      {/* Max Tags Counter */}
      {maxTags !== undefined && (
        <p className="mt-1 text-xs text-[#65676B] text-right">
          {tags.length} / {maxTags} tags
        </p>
      )}
    </div>
  );
}