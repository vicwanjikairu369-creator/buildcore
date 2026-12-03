"use client";

import React, { useState, useRef, useEffect, useId, useCallback } from "react";

// --- Utility Functions (Local Time Safe) ---
const formatDate = (date: Date | null): string => {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const parseDate = (value: string): Date | null => {
  if (!value) return null;
  const [y = 0, m = 0, d = 0] = value.split("-").map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  // Note: Month is 0-indexed in JS
  return new Date(y, m - 1, d);
};

const isSameDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

const getDaysInMonth = (year: number, month: number) => {
  return new Date(year, month + 1, 0).getDate();
};

const getFirstDayOfMonth = (year: number, month: number, weekStartsOn: number) => {
  const day = new Date(year, month, 1).getDay();
  // Adjust for week start (0 = Sunday, 1 = Monday, etc.)
  return (day - weekStartsOn + 7) % 7;
};

// --- Types ---
type DatePickerProps = {
  /** Controlled value in YYYY-MM-DD format */
  value?: string;
  /** Uncontrolled default value */
  defaultValue?: string;
  /** Callback fired when date changes */
  onChange?: (value: string) => void;
  /** Minimum selectable date (YYYY-MM-DD) */
  minDate?: string;
  /** Maximum selectable date (YYYY-MM-DD) */
  maxDate?: string;
  /** Array of disabled dates (YYYY-MM-DD) */
  disabledDates?: string[];
  /** Input label */
  label?: string;
  /** Description below label */
  description?: string;
  /** Error message */
  error?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Allow clearing the date */
  clearable?: boolean;
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn?: 0 | 1;
  /** Custom CSS classes for the wrapper */
  className?: string;
};

export function DatePicker({
  value: controlledValue,
  defaultValue = "",
  onChange,
  minDate,
  maxDate,
  disabledDates = [],
  label,
  description,
  error,
  placeholder = "Select a date...",
  clearable = true,
  weekStartsOn = 0,
  className = "",
}: DatePickerProps) {
  // --- State ---
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const initial = parseDate(controlledValue || defaultValue) || new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const [focusedDate, setFocusedDate] = useState<Date | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;
  const selectedDate = parseDate(currentValue);

  // --- Handlers ---
  const handleSelectDate = (date: Date) => {
    const formatted = formatDate(date);
    
    // Validate constraints
    if (minDate && formatted < minDate) return;
    if (maxDate && formatted > maxDate) return;
    if (disabledDates.includes(formatted)) return;

    if (!isControlled) setInternalValue(formatted);
    onChange?.(formatted);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isControlled) setInternalValue("");
    onChange?.("");
    setIsOpen(false);
  };

  const changeMonth = (offset: number) => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1));
  };

  const changeYear = (offset: number) => {
    setViewDate(new Date(viewDate.getFullYear() + offset, viewDate.getMonth(), 1));
  };

  // --- Effects ---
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

  // Sync viewDate with selected date when opening
  useEffect(() => {
    if (isOpen) {
      const baseDate = selectedDate || new Date();
      setViewDate(new Date(baseDate.getFullYear(), baseDate.getMonth(), 1));
      setFocusedDate(baseDate);
      
      // Focus the grid after a short delay for animation
      setTimeout(() => gridRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // --- Keyboard Navigation ---
  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    if (!focusedDate) return;
    const newDate = new Date(focusedDate);
    let handled = true;

    switch (e.key) {
      case "ArrowLeft": newDate.setDate(focusedDate.getDate() - 1); break;
      case "ArrowRight": newDate.setDate(focusedDate.getDate() + 1); break;
      case "ArrowUp": newDate.setDate(focusedDate.getDate() - 7); break;
      case "ArrowDown": newDate.setDate(focusedDate.getDate() + 7); break;
      case "Home": newDate.setDate(1); break;
      case "End": newDate.setDate(getDaysInMonth(focusedDate.getFullYear(), focusedDate.getMonth())); break;
      case "PageUp": 
        if (e.shiftKey) changeYear(-1); else changeMonth(-1); 
        break;
      case "PageDown": 
        if (e.shiftKey) changeYear(1); else changeMonth(1); 
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        handleSelectDate(focusedDate);
        return;
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        inputRef.current?.focus();
        return;
      default:
        handled = false;
    }

    if (handled) {
      e.preventDefault();
      setFocusedDate(newDate);
      // Update view month if focus moves outside current view
      if (newDate.getMonth() !== viewDate.getMonth() || newDate.getFullYear() !== viewDate.getFullYear()) {
        setViewDate(new Date(newDate.getFullYear(), newDate.getMonth(), 1));
      }
    }
  };

  // --- Render Helpers ---
  const renderCalendar = () => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month, weekStartsOn);

    const days = [];
    // Empty slots for days before the 1st
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="w-8 h-8 md:w-9 md:h-9" />);
    }

    // Actual days
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const formatted = formatDate(date);
      const isSelected = selectedDate && isSameDay(date, selectedDate);
      const isToday = isSameDay(date, new Date());
      const isFocused = focusedDate && isSameDay(date, focusedDate);
      
      const isDisabled = 
        (minDate && formatted < minDate) ||
        (maxDate && formatted > maxDate) ||
        disabledDates.includes(formatted);

      const dayProps = {
        role: "gridcell",
        "aria-selected": isSelected ?? false,
        "aria-disabled": isDisabled,
        "aria-label": date.toLocaleDateString("en-US", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        tabIndex: isFocused ? 0 : -1,
      };

      days.push(
        <button
          key={formatted}
          {...dayProps}
          onClick={() => !isDisabled && handleSelectDate(date)}
          className={`w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-md text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]
            ${isDisabled ? "text-[#65676B] opacity-50 cursor-not-allowed" : "hover:bg-[#F2F4F7] cursor-pointer"}
            ${isSelected ? "bg-[#0866FF] text-white font-semibold hover:bg-blue-600" : ""}
            ${isToday && !isSelected ? "border border-[#0866FF] text-[#0866FF] font-semibold" : ""}
            ${isFocused && !isSelected ? "ring-2 ring-[#0866FF]" : ""}
            ${!isSelected && !isDisabled ? "text-[#171717]" : ""}
          `}
        >
          {day}
        </button>
      );
    }
    return days;
  };

  const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const orderedWeekDays = weekStartsOn === 1 
    ? [...weekDays.slice(1), weekDays[0]] 
    : weekDays;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Label */}
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Input */}
      <div className="relative">
        <input
          ref={inputRef}
          id={uniqueId}
          type="text"
          readOnly
          value={selectedDate ? formatDate(selectedDate) : ""}
          placeholder={placeholder}
          onClick={() => setIsOpen(!isOpen)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsOpen(true);
            }
          }}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-invalid={!!error}
          aria-describedby={error ? `${uniqueId}-error` : undefined}
          className={`w-full px-3 py-2 text-sm bg-white border rounded-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0866FF] 
            ${error ? "border-[#D92D20]" : "border-[#E4E6EB]"}
            ${!selectedDate ? "text-[#65676B]" : "text-[#171717]"}
          `}
        />
        
        {/* Calendar Icon & Clear Button */}
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
          {clearable && selectedDate && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear date"
              className="p-1 text-[#65676B] hover:text-[#171717] rounded-full hover:bg-[#F2F4F7]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
          <svg className="w-5 h-5 text-[#65676B] pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      </div>

      {/* Error */}
      {error && <p id={`${uniqueId}-error`} className="mt-1 text-xs text-[#D92D20]">{error}</p>}

      {/* Calendar Popover */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="absolute z-50 mt-1 w-72 bg-white border border-[#E4E6EB] rounded-xl shadow-lg p-3 animate-in fade-in zoom-in-95 motion-reduce:transition-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => changeYear(-1)} aria-label="Previous year" className="p-1 hover:bg-[#F2F4F7] rounded-md">
              <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            </button>
            <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="p-1 hover:bg-[#F2F4F7] rounded-md">
              <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            </button>
            
            <div className="font-semibold text-sm text-[#171717]">
              {viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>

            <button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="p-1 hover:bg-[#F2F4F7] rounded-md">
              <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
            <button type="button" onClick={() => changeYear(1)} aria-label="Next year" className="p-1 hover:bg-[#F2F4F7] rounded-md">
              <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
            </button>
          </div>

          {/* Grid */}
          <div 
            ref={gridRef}
            role="grid" 
            aria-label="Calendar"
            onKeyDown={handleGridKeyDown}
            className="focus:outline-none"
            tabIndex={0}
          >
            {/* Weekday Headers */}
            <div role="row" className="grid grid-cols-7 mb-1">
              {orderedWeekDays.map(day => (
                <div key={day} role="columnheader" className="text-center text-xs font-medium text-[#65676B] py-1">
                  {day}
                </div>
              ))}
            </div>
            
            {/* Days */}
            <div className="grid grid-cols-7 gap-y-1">
              {renderCalendar()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}