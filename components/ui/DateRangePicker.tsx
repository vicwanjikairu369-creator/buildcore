"use client";

import React, { useState, useRef, useEffect, useId } from "react";

// --- Utilities (Local Time Safe) ---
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
  return (day - weekStartsOn + 7) % 7;
};

// --- Types ---
export type DateRange = { start: string; end: string };
export type Preset = { label: string; getValue: () => DateRange };

type DateRangePickerProps = {
  /** Controlled value */
  value?: DateRange;
  /** Uncontrolled default value */
  defaultValue?: DateRange;
  /** Callback fired when range changes */
  onChange?: (range: DateRange) => void;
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
  /** Preset options to show above the calendar */
  presets?: Preset[];
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn?: 0 | 1;
  /** Custom CSS classes */
  className?: string;
};

export function DateRangePicker({
  value: controlledValue,
  defaultValue = { start: "", end: "" },
  onChange,
  minDate,
  maxDate,
  disabledDates = [],
  label,
  description,
  error,
  placeholder = "Select date range...",
  presets = [],
  weekStartsOn = 0,
  className = "",
}: DateRangePickerProps) {
  // --- State ---
  const [internalValue, setInternalValue] = useState<DateRange>(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const initial = parseDate(controlledValue?.start || defaultValue.start) || new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const [focusedDate, setFocusedDate] = useState<Date | null>(null);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [selectingEnd, setSelectingEnd] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const currentRange = isControlled ? controlledValue : internalValue;
  const startDate = parseDate(currentRange.start);
  const endDate = parseDate(currentRange.end);

  // --- Handlers ---
  const handleDayClick = (date: Date) => {
    const formatted = formatDate(date);
    if (minDate && formatted < minDate) return;
    if (maxDate && formatted > maxDate) return;
    if (disabledDates.includes(formatted)) return;

    let newRange: DateRange;

    if (!selectingEnd || !startDate || date < startDate) {
      // Start new selection
      newRange = { start: formatted, end: "" };
      setSelectingEnd(true);
    } else {
      // Finish selection
      newRange = { start: currentRange.start, end: formatted };
      setSelectingEnd(false);
    }

    if (!isControlled) setInternalValue(newRange);
    onChange?.(newRange);

    if (!newRange.end) {
      // Keep calendar open to select end date
    } else {
      setIsOpen(false);
    }
  };

  const handlePresetClick = (preset: Preset) => {
    const newRange = preset.getValue();
    if (!isControlled) setInternalValue(newRange);
    onChange?.(newRange);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    const emptyRange = { start: "", end: "" };
    if (!isControlled) setInternalValue(emptyRange);
    onChange?.(emptyRange);
    setIsOpen(false);
    setSelectingEnd(false);
  };

  // --- Effects ---
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const baseDate = startDate || new Date();
      setViewDate(new Date(baseDate.getFullYear(), baseDate.getMonth(), 1));
      setFocusedDate(baseDate);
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
      case "Enter":
      case " ":
        e.preventDefault();
        handleDayClick(focusedDate);
        return;
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        return;
      default:
        handled = false;
    }

    if (handled) {
      e.preventDefault();
      setFocusedDate(newDate);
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
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="w-8 h-8 md:w-9 md:h-9" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const formatted = formatDate(date);
      const isStart = startDate && isSameDay(date, startDate);
      const isEnd = endDate && isSameDay(date, endDate);
      
      // Range highlighting logic
      const isInRange = 
        (startDate && endDate && date > startDate && date < endDate) ||
        (startDate && !endDate && hoverDate && date > startDate && date <= hoverDate);

      const isSelected = isStart || isEnd;
      const isFocused = focusedDate && isSameDay(date, focusedDate);
      
      const isDisabled = 
        (minDate && formatted < minDate) ||
        (maxDate && formatted > maxDate) ||
        disabledDates.includes(formatted);

      days.push(
        <button
          key={formatted}
          role="gridcell"
          aria-selected={isSelected ?? false}
          aria-disabled={isDisabled}
          tabIndex={isFocused ? 0 : -1}
          onClick={() => !isDisabled && handleDayClick(date)}
          onMouseEnter={() => setHoverDate(date)}
          onMouseLeave={() => setHoverDate(null)}
          className={`relative w-8 h-8 md:w-9 md:h-9 flex items-center justify-center text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] transition-colors
            ${isDisabled ? "text-[#65676B] opacity-50 cursor-not-allowed" : "hover:bg-[#F2F4F7] cursor-pointer"}
            ${isInRange ? "bg-[#F2F4F7] rounded-none" : ""}
            ${isSelected ? "bg-[#0866FF] text-white font-semibold rounded-md z-10" : ""}
            ${isFocused && !isSelected ? "ring-2 ring-[#0866FF] rounded-md z-10" : ""}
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
  const orderedWeekDays = weekStartsOn === 1 ? [...weekDays.slice(1), weekDays[0]] : weekDays;

  const displayValue = currentRange.start && currentRange.end 
    ? `${currentRange.start} to ${currentRange.end}`
    : currentRange.start 
      ? `${currentRange.start} to ...` 
      : "";

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && <label className="block text-sm font-medium text-[#171717] mb-1.5">{label}</label>}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Input */}
      <div className="relative">
        <input
          type="text"
          readOnly
          value={displayValue}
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
          className={`w-full px-3 py-2 text-sm bg-white border rounded-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0866FF] 
            ${error ? "border-[#D92D20]" : "border-[#E4E6EB]"}
            ${!displayValue ? "text-[#65676B]" : "text-[#171717]"}
          `}
        />
        
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
          {displayValue && (
            <button type="button" onClick={handleClear} aria-label="Clear range" className="p-1 text-[#65676B] hover:text-[#171717] rounded-full hover:bg-[#F2F4F7]">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
          <svg className="w-5 h-5 text-[#65676B] pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
        </div>
      </div>

      {error && <p className="mt-1 text-xs text-[#D92D20]">{error}</p>}

      {/* Popover */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-72 md:w-80 bg-white border border-[#E4E6EB] rounded-xl shadow-lg p-3 animate-in fade-in zoom-in-95 motion-reduce:transition-none">
          
          {/* Presets */}
          {presets.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 pb-3 border-b border-[#E4E6EB]">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => handlePresetClick(preset)}
                  className="px-2.5 py-1 text-xs font-medium text-[#0866FF] bg-[#0866FF]/10 rounded-md hover:bg-[#0866FF]/20 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))} aria-label="Previous month" className="p-1 hover:bg-[#F2F4F7] rounded-md">
              <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            </button>
            <div className="font-semibold text-sm text-[#171717]">
              {viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))} aria-label="Next month" className="p-1 hover:bg-[#F2F4F7] rounded-md">
              <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>

          {/* Grid */}
          <div ref={gridRef} role="grid" onKeyDown={handleGridKeyDown} className="focus:outline-none" tabIndex={0}>
            <div role="row" className="grid grid-cols-7 mb-1">
              {orderedWeekDays.map(day => (
                <div key={day} role="columnheader" className="text-center text-xs font-medium text-[#65676B] py-1">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1">{renderCalendar()}</div>
          </div>
          
          <div className="mt-3 pt-2 border-t border-[#E4E6EB] text-center text-xs text-[#65676B]">
            {selectingEnd ? "Select end date" : "Select start date"}
          </div>
        </div>
      )}
    </div>
  );
}