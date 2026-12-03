"use client";

import React, { useState, useRef, useEffect, useMemo, useId } from "react";

// --- Utilities ---
const formatTimeDisplay = (time24: string, format: "12h" | "24h") => {
  if (!time24) return "";
  const [h = 0, m = 0] = time24.split(":").map(Number);
  
  if (format === "24h") {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const generateTimeOptions = (
  interval: number,
  minTime?: string,
  maxTime?: string,
  format: "12h" | "24h" = "12h"
) => {
  const options = [];
  
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += interval) {
      const time24 = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      
      // Apply constraints
      if (minTime && time24 < minTime) continue;
      if (maxTime && time24 > maxTime) continue;

      options.push({
        value: time24,
        label: formatTimeDisplay(time24, format),
      });
    }
  }
  return options;
};

// --- Types ---
type TimePickerProps = {
  /** Controlled value in HH:mm format (24-hour) */
  value?: string;
  /** Uncontrolled default value */
  defaultValue?: string;
  /** Callback fired when time changes */
  onChange?: (value: string) => void;
  /** 12-hour or 24-hour display */
  format?: "12h" | "24h";
  /** Interval between options in minutes */
  minuteInterval?: 1 | 5 | 10 | 15 | 30 | 60;
  /** Minimum selectable time (HH:mm) */
  minTime?: string;
  /** Maximum selectable time (HH:mm) */
  maxTime?: string;
  /** Label text */
  label?: string;
  /** Description below label */
  description?: string;
  /** Error message */
  error?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Allow clearing the value */
  clearable?: boolean;
  /** Custom CSS classes */
  className?: string;
};

export function TimePicker({
  value: controlledValue,
  defaultValue = "",
  onChange,
  format = "12h",
  minuteInterval = 15,
  minTime,
  maxTime,
  label,
  description,
  error,
  placeholder = "Select a time...",
  clearable = true,
  className = "",
}: TimePickerProps) {
  // --- State ---
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;

  // Generate options based on constraints
  const timeOptions = useMemo(() => {
    return generateTimeOptions(minuteInterval, minTime, maxTime, format);
  }, [minuteInterval, minTime, maxTime, format]);

  // Find index of currently selected value
  const selectedIndex = timeOptions.findIndex((opt) => opt.value === currentValue);

  // --- Handlers ---
  const handleSelect = (val: string) => {
    if (!isControlled) setInternalValue(val);
    onChange?.(val);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isControlled) setInternalValue("");
    onChange?.("");
    setIsOpen(false);
  };

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Focus and scroll to selected option when opening
  useEffect(() => {
    if (isOpen) {
      const indexToFocus = selectedIndex >= 0 ? selectedIndex : 0;
      setFocusedIndex(indexToFocus);
      
      setTimeout(() => {
        const activeEl = document.getElementById(`${uniqueId}-option-${indexToFocus}`);
        activeEl?.scrollIntoView({ block: "center" });
      }, 50);
    } else {
      setFocusedIndex(-1);
    }
  }, [isOpen, selectedIndex, uniqueId]);

  // --- Keyboard Navigation ---
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = Math.min(prev + 1, timeOptions.length - 1);
          document.getElementById(`${uniqueId}-option-${next}`)?.scrollIntoView({ block: "nearest" });
          return next;
        });
        break;
      case "ArrowUp":
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = Math.max(prev - 1, 0);
          document.getElementById(`${uniqueId}-option-${next}`)?.scrollIntoView({ block: "nearest" });
          return next;
        });
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (focusedIndex >= 0 && timeOptions[focusedIndex]) {
          handleSelect(timeOptions[focusedIndex].value);
        }
        break;
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        inputRef.current?.focus();
        break;
      case "Tab":
        setIsOpen(false);
        break;
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Label & Description */}
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Input Field */}
      <div className="relative">
        <input
          ref={inputRef}
          id={uniqueId}
          type="text"
          readOnly
          value={formatTimeDisplay(currentValue, format)}
          placeholder={placeholder}
          onClick={() => setIsOpen(!isOpen)}
          onKeyDown={handleKeyDown}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${uniqueId}-listbox` : undefined}
          aria-haspopup="listbox"
          aria-invalid={!!error}
          aria-describedby={error ? `${uniqueId}-error` : undefined}
          className={`w-full px-3 py-2 text-sm bg-white border rounded-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0866FF] 
            ${error ? "border-[#D92D20]" : "border-[#E4E6EB]"}
            ${!currentValue ? "text-[#65676B]" : "text-[#171717]"}
          `}
        />
        
        {/* Icons */}
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
          {clearable && currentValue && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear time"
              className="p-1 text-[#65676B] hover:text-[#171717] rounded-full hover:bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
          <svg className="w-5 h-5 text-[#65676B] pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      {/* Error Message */}
      {error && <p id={`${uniqueId}-error`} className="mt-1 text-xs text-[#D92D20]">{error}</p>}

      {/* Dropdown List */}
      {isOpen && (
        <div
          id={`${uniqueId}-listbox`}
          ref={listRef}
          role="listbox"
          aria-label="Time options"
          className="absolute z-50 w-full mt-1 max-h-60 overflow-y-auto bg-white border border-[#E4E6EB] rounded-md shadow-lg py-1 animate-in fade-in zoom-in-95 motion-reduce:transition-none"
        >
          {timeOptions.length === 0 ? (
            <div className="px-3 py-2 text-sm text-[#65676B] text-center">
              No available times.
            </div>
          ) : (
            timeOptions.map((opt, index) => {
              const isSelected = opt.value === currentValue;
              const isFocused = index === focusedIndex;

              return (
                <div
                  key={opt.value}
                  id={`${uniqueId}-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  onMouseEnter={() => setFocusedIndex(index)}
                  className={`px-3 py-2 text-sm cursor-pointer transition-colors
                    ${isSelected ? "bg-[#0866FF] text-white font-medium" : "text-[#171717]"}
                    ${!isSelected && isFocused ? "bg-[#F2F4F7]" : ""}
                    ${!isSelected && !isFocused ? "hover:bg-[#F2F4F7]" : ""}
                  `}
                >
                  {opt.label}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}