"use client";

import React, { useState, useRef, useId } from "react";

type SearchInputProps = {
  /** Controlled search value */
  value?: string;
  /** Uncontrolled default value */
  defaultValue?: string;
  /** Callback fired on every keystroke */
  onChange?: (value: string) => void;
  /** Callback fired when a search is submitted (Enter or Button click). Receives trimmed value. */
  onSearch?: (value: string) => void;
  /** Input label */
  label?: string;
  /** Helper text below the input */
  description?: string;
  /** Error message */
  error?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Minimum character length required to submit (default: 1) */
  minLength?: number;
  /** Maximum character length (default: 100) */
  maxLength?: number;
  /** Disable the entire component */
  disabled?: boolean;
  /** Loading state (disables submission and shows spinner) */
  loading?: boolean;
  /** Show an explicit submit button */
  showButton?: boolean;
  /** Button text (default: "Search") */
  buttonLabel?: string;
  /** Custom CSS classes */
  className?: string;
};

export function SearchInput({
  value: controlledValue,
  defaultValue = "",
  onChange,
  onSearch,
  label,
  description,
  error,
  placeholder = "Search...",
  minLength = 1,
  maxLength = 100,
  disabled = false,
  loading = false,
  showButton = false,
  buttonLabel = "Search",
  className = "",
}: SearchInputProps) {
  // --- State ---
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [localError, setLocalError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;
  const isInteractionDisabled = disabled || loading;

  const displayError = error || localError;

  // --- Handlers ---
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.length > maxLength) return;

    if (!isControlled) setInternalValue(val);
    onChange?.(val);
    if (localError) setLocalError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isInteractionDisabled) return;

    const trimmed = currentValue.trim();

    if (trimmed.length < minLength) {
      setLocalError(`Please enter at least ${minLength} character(s).`);
      return;
    }

    setLocalError(null);
    onSearch?.(trimmed);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isInteractionDisabled) return;
    
    if (!isControlled) setInternalValue("");
    onChange?.("");
    setLocalError(null);
    inputRef.current?.focus();
  };

  return (
    <div className={`w-full ${className}`}>
      {/* Label */}
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Form Container */}
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex items-center gap-2"
      >
        <div
          className={`relative flex items-center flex-1 w-full bg-white border rounded-md transition-colors overflow-hidden
            ${disabled ? "bg-[#F2F4F7] cursor-not-allowed opacity-60 border-[#E4E6EB]" : ""}
            ${!disabled && displayError ? "border-[#D92D20]" : ""}
            ${!disabled && !displayError ? "border-[#E4E6EB] focus-within:ring-2 focus-within:ring-[#0866FF] focus-within:border-[#0866FF]" : ""}
          `}
        >
          {/* Search Icon */}
          <div className="pl-3 pr-2 shrink-0 text-[#65676B]" aria-hidden="true">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {/* Input */}
          <input
            ref={inputRef}
            id={uniqueId}
            type="search"
            role="searchbox"
            value={currentValue}
            onChange={handleChange}
            disabled={isInteractionDisabled}
            placeholder={placeholder}
            maxLength={maxLength}
            aria-invalid={!!displayError}
            aria-describedby={displayError ? `${uniqueId}-error` : undefined}
            className={`flex-1 w-full bg-transparent border-none outline-none text-sm text-[#171717] placeholder-[#65676B] py-2.5 pr-2 
              ${isInteractionDisabled ? "cursor-not-allowed" : ""}
              [&::-webkit-search-cancel-button]:hidden
            `}
            autoComplete="off"
          />

          {/* Clear Button */}
          {currentValue.length > 0 && !isInteractionDisabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="p-1.5 mr-1 text-[#65676B] hover:text-[#171717] rounded-full hover:bg-[#F2F4F7] shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Submit Button */}
        {showButton && (
          <button
            type="submit"
            disabled={isInteractionDisabled || currentValue.trim().length < minLength}
            className={`shrink-0 px-4 py-2.5 text-sm font-semibold text-white bg-[#0866FF] rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2
              ${isInteractionDisabled || currentValue.trim().length < minLength ? "opacity-50 cursor-not-allowed" : "hover:bg-blue-600"}
            `}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Searching...
              </span>
            ) : (
              buttonLabel
            )}
          </button>
        )}
      </form>

      {/* Error Message */}
      {displayError && (
        <p id={`${uniqueId}-error`} className="mt-1 text-xs text-[#D92D20]" role="alert">
          {displayError}
        </p>
      )}

      {/* Loading Indicator (when no button is shown) */}
      {loading && !showButton && (
        <p className="mt-1 text-xs text-[#65676B] flex items-center gap-1.5" role="status">
          <svg className="w-3 h-3 animate-spin text-[#0866FF]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Searching...
        </p>
      )}
    </div>
  );
}