"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";

// --- Utilities ---
const formatDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const isSameDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
const getFirstDayOfMonth = (year: number, month: number, weekStartsOn: number) => {
  const day = new Date(year, month, 1).getDay();
  return (day - weekStartsOn + 7) % 7;
};

// --- Types ---
export type CalendarEvent = {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  description?: string;
  time?: string;
  category?: string;
  color?: string; // Optional override, defaults to primary blue
};

type CalendarProps = {
  /** Array of events to display */
  events?: CalendarEvent[];
  /** Controlled selected date (YYYY-MM-DD) */
  selectedDate?: string;
  /** Uncontrolled default selected date */
  defaultSelectedDate?: string;
  /** Callback when a date is clicked */
  onDateSelect?: (date: string) => void;
  /** Callback when an event is clicked */
  onEventSelect?: (event: CalendarEvent) => void;
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn?: 0 | 1;
  /** Max events to show per day before showing "+ X more" */
  maxEventsPerDay?: number;
  /** Hide the event list and only show dots */
  compact?: boolean;
  /** Disable date selection */
  readOnly?: boolean;
  /** Custom CSS classes */
  className?: string;
};

export function Calendar({
  events = [],
  selectedDate: controlledDate,
  defaultSelectedDate,
  onDateSelect,
  onEventSelect,
  weekStartsOn = 0,
  maxEventsPerDay = 3,
  compact = false,
  readOnly = false,
  className = "",
}: CalendarProps) {
  // --- State ---
  const [internalDate, setInternalDate] = useState(defaultSelectedDate || "");
  const [viewDate, setViewDate] = useState(() => {
    const base = controlledDate || defaultSelectedDate ? new Date(controlledDate || defaultSelectedDate!) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [focusedDate, setFocusedDate] = useState<Date>(new Date());
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);

  const isControlled = controlledDate !== undefined;
  const currentDateStr = isControlled ? controlledDate : internalDate;
  const selectedDate = currentDateStr ? new Date(currentDateStr) : null;

  // Group events by date for fast lookup
  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    events.forEach((ev) => {
      const bucket = map[ev.date];
      if (bucket) bucket.push(ev);
      else map[ev.date] = [ev];
    });
    return map;
  }, [events]);

  // --- Handlers ---
  const handleDateClick = (date: Date) => {
    if (readOnly) return;
    const formatted = formatDate(date);
    if (!isControlled) setInternalDate(formatted);
    onDateSelect?.(formatted);
    setFocusedDate(date);
    setExpandedDay(null);
  };

  const changeMonth = (offset: number) => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setFocusedDate(today);
    if (!readOnly) handleDateClick(today);
  };

  // --- Keyboard Navigation ---
  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    const newDate = new Date(focusedDate);
    let handled = true;

    switch (e.key) {
      case "ArrowLeft": newDate.setDate(focusedDate.getDate() - 1); break;
      case "ArrowRight": newDate.setDate(focusedDate.getDate() + 1); break;
      case "ArrowUp": newDate.setDate(focusedDate.getDate() - 7); break;
      case "ArrowDown": newDate.setDate(focusedDate.getDate() + 7); break;
      case "Home": newDate.setDate(focusedDate.getDate() - focusedDate.getDay() + weekStartsOn); break;
      case "End": newDate.setDate(focusedDate.getDate() + (6 - focusedDate.getDay() + weekStartsOn)); break;
      case "PageUp": 
        if (e.shiftKey) newDate.setFullYear(focusedDate.getFullYear() - 1);
        else newDate.setMonth(focusedDate.getMonth() - 1);
        break;
      case "PageDown": 
        if (e.shiftKey) newDate.setFullYear(focusedDate.getFullYear() + 1);
        else newDate.setMonth(focusedDate.getMonth() + 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        handleDateClick(focusedDate);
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
  const renderDays = () => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month, weekStartsOn);

    const days = [];
    // Empty slots
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-24 md:h-28 border-t border-[#E4E6EB] bg-[#F2F4F7]/30" />);
    }

    // Actual days
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const formatted = formatDate(date);
      const dayEvents = eventsByDate[formatted] || [];
      const isToday = isSameDay(date, new Date());
      const isSelected = selectedDate && isSameDay(date, selectedDate);
      const isFocused = isSameDay(date, focusedDate);
      const isExpanded = expandedDay === formatted;

      days.push(
        <div
          key={formatted}
          role="gridcell"
          aria-selected={isSelected ?? false}
          onClick={() => handleDateClick(date)}
          onMouseEnter={() => !readOnly && setFocusedDate(date)}
          className={`relative h-24 md:h-28 border-t border-[#E4E6EB] p-1 md:p-2 flex flex-col transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:z-10
            ${isSelected ? "bg-[#0866FF]/5" : "bg-white hover:bg-[#F2F4F7]/50"}
            ${!readOnly ? "cursor-pointer" : "cursor-default"}
          `}
          tabIndex={isFocused ? 0 : -1}
        >
          {/* Date Header */}
          <div className="flex justify-between items-start mb-1">
            <span
              className={`w-6 h-6 md:w-7 md:h-7 flex items-center justify-center rounded-full text-xs md:text-sm font-medium
                ${isSelected ? "bg-[#0866FF] text-white" : isToday ? "text-[#0866FF] border border-[#0866FF]" : "text-[#171717]"}
              `}
            >
              {day}
            </span>
            {dayEvents.length > maxEventsPerDay && !compact && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedDay(isExpanded ? null : formatted);
                }}
                className="text-[10px] text-[#0866FF] hover:underline"
              >
                +{dayEvents.length - maxEventsPerDay} more
              </button>
            )}
          </div>

          {/* Events List */}
          {!compact && (
            <div className={`flex-1 overflow-hidden space-y-1 ${isExpanded ? "max-h-full overflow-y-auto" : ""}`}>
              {(isExpanded ? dayEvents : dayEvents.slice(0, maxEventsPerDay)).map((ev) => (
                <button
                  key={ev.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEventSelect?.(ev);
                  }}
                  className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] md:text-xs truncate transition-colors
                    bg-[#F2F4F7] hover:bg-[#E4E6EB] text-[#171717] border-l-2 border-[#0866FF]
                  `}
                  style={ev.color ? { borderLeftColor: ev.color } : {}}
                >
                  {ev.time && <span className="font-semibold mr-1 opacity-70">{ev.time}</span>}
                  {ev.title}
                </button>
              ))}
            </div>
          )}

          {/* Compact Dots */}
          {compact && dayEvents.length > 0 && (
            <div className="flex gap-1 mt-auto flex-wrap">
              {dayEvents.slice(0, 3).map((ev) => (
                <div key={ev.id} className="w-1.5 h-1.5 rounded-full bg-[#0866FF]" />
              ))}
              {dayEvents.length > 3 && <div className="w-1.5 h-1.5 rounded-full bg-[#65676B]" />}
            </div>
          )}
        </div>
      );
    }
    return days;
  };

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const orderedWeekDays = weekStartsOn === 1 ? [...weekDays.slice(1), weekDays[0]] : weekDays;

  return (
    <div className={`bg-white border border-[#E4E6EB] rounded-xl shadow-sm overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 md:p-4 border-b border-[#E4E6EB]">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-[#171717]">
            {viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => changeMonth(-1)} aria-label="Previous month" className="p-1.5 hover:bg-[#F2F4F7] rounded-md text-[#65676B]">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <button onClick={goToToday} className="px-2 py-1 text-xs font-medium text-[#0866FF] hover:bg-[#F2F4F7] rounded-md">
            Today
          </button>
          <button onClick={() => changeMonth(1)} aria-label="Next month" className="p-1.5 hover:bg-[#F2F4F7] rounded-md text-[#65676B]">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div 
        ref={gridRef} 
        role="grid" 
        aria-label="Calendar" 
        onKeyDown={handleGridKeyDown}
        className="focus:outline-none"
      >
        {/* Weekday Headers */}
        <div role="row" className="grid grid-cols-7 bg-[#F2F4F7]/50">
          {orderedWeekDays.map((day) => {
            if (!day) return null;
            return (
              <div key={day} role="columnheader" className="py-2 text-center text-xs font-semibold text-[#65676B]">
                <span className="hidden md:inline">{day}</span>
                <span className="md:hidden">{day.slice(0, 1)}</span>
              </div>
            );
          })}
        </div>

        {/* Days */}
        <div className="grid grid-cols-7 border-l border-[#E4E6EB]">
          {renderDays()}
        </div>
      </div>
    </div>
  );
}