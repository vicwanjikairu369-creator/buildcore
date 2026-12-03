"use client";

import React, { useState, useRef, useEffect, useMemo, useId, useCallback } from "react";

// --- Types ---
export type ComboboxOption = {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  group?: string;
};

type ComboboxProps = {
  options: ComboboxOption[];
  value?: string | string[];
  defaultValue?: string | string[];
  onChange?: (value: string | string[]) => void;
  multiple?: boolean;
  label?: string;
  description?: string;
  error?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  clearable?: boolean;
  disabled?: boolean;
  customFilter?: (option: ComboboxOption, query: string) => boolean;
  className?: string;
};

export function Combobox({
  options,
  value: controlledValue,
  defaultValue,
  onChange,
  multiple = false,
  label,
  description,
  error,
  placeholder = "Select an option...",
  searchPlaceholder = "Search...",
  emptyMessage = "No options found.",
  clearable = true,
  disabled = false,
  customFilter,
  className = "",
}: ComboboxProps) {
  // --- State ---
  const [internalValue, setInternalValue] = useState<string | string[]>(
    defaultValue || (multiple ? [] : "")
  );
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;

  const isSelected = (val: string) => 
    multiple ? (currentValue as string[]).includes(val) : currentValue === val;

  // --- Filtering ---
  const filteredOptions = useMemo(() => {
    if (!search) return options;
    const query = search.toLowerCase();
    return options.filter((opt) => {
      if (customFilter) return customFilter(opt, query);
      return (
        opt.label.toLowerCase().includes(query) ||
        opt.description?.toLowerCase().includes(query)
      );
    });
  }, [options, search, customFilter]);

  // Grouping
  const groupedOptions = useMemo(() => {
    const groups: Record<string, ComboboxOption[]> = {};
    filteredOptions.forEach((opt) => {
      const group = opt.group || "General";
      if (!groups[group]) groups[group] = [];
      groups[group].push(opt);
    });
    return groups;
  }, [filteredOptions]);

  // Flattened list for keyboard navigation
  const flatOptions = useMemo(() => {
    return Object.values(groupedOptions).flat();
  }, [groupedOptions]);

  // --- Handlers ---
  const handleSelect = (option: ComboboxOption) => {
    if (option.disabled) return;

    let newValue: string | string[];
    
    if (multiple) {
      const arr = Array.isArray(currentValue) ? currentValue : [];
      newValue = arr.includes(option.value)
        ? arr.filter((v) => v !== option.value)
        : [...arr, option.value];
    } else {
      newValue = option.value;
      setIsOpen(false);
    }

    if (!isControlled) setInternalValue(newValue);
    onChange?.(newValue);
    setSearch("");
    inputRef.current?.focus();
  };

  const handleRemove = (valToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!multiple) return;
    const arr = Array.isArray(currentValue) ? currentValue : [];
    const newValue = arr.filter((v) => v !== valToRemove);
    if (!isControlled) setInternalValue(newValue);
    onChange?.(newValue);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    const empty = multiple ? [] : "";
    if (!isControlled) setInternalValue(empty);
    onChange?.(empty);
    setSearch("");
    setIsOpen(false);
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

  // Sync focused index to selected option when opening
  useEffect(() => {
    if (isOpen) {
      const index = flatOptions.findIndex((opt) => isSelected(opt.value));
      setFocusedIndex(index >= 0 ? index : 0);
    } else {
      setFocusedIndex(-1);
      setSearch("");
    }
  }, [isOpen]); // Note: intentionally omitting flatOptions/isSelected to prevent resetting on type

  // Scroll focused item into view
  useEffect(() => {
    if (isOpen && focusedIndex >= 0) {
      const el = document.getElementById(`${uniqueId}-opt-${focusedIndex}`);
      el?.scrollIntoView({ block: "nearest" });
    }
  }, [focusedIndex, isOpen, uniqueId]);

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
          let next = prev + 1;
          while (next < flatOptions.length && flatOptions[next]?.disabled) next++;
          return next < flatOptions.length ? next : prev;
        });
        break;
      case "ArrowUp":
        e.preventDefault();
        setFocusedIndex((prev) => {
          let next = prev - 1;
          while (next >= 0 && flatOptions[next]?.disabled) next--;
          return next >= 0 ? next : prev;
        });
        break;
      case "Home":
        e.preventDefault();
        setFocusedIndex(0);
        break;
      case "End":
        e.preventDefault();
        setFocusedIndex(flatOptions.length - 1);
        break;
      case "Enter":
        e.preventDefault();
        if (focusedIndex >= 0) {
          const option = flatOptions[focusedIndex];
          if (option) handleSelect(option);
        }
        break;
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        inputRef.current?.focus();
        break;
      case "Backspace":
        if (!search && multiple && (currentValue as string[]).length > 0) {
          const arr = [...(currentValue as string[])];
          const last = arr.pop();
          if (last) {
            const empty = arr;
            if (!isControlled) setInternalValue(empty);
            onChange?.(empty);
          }
        }
        break;
    }
  };

  // --- Render Helpers ---
  const selectedLabels = multiple
    ? options.filter((o) => (currentValue as string[]).includes(o.value))
    : options.filter((o) => o.value === currentValue);

  const displayValue = !multiple && selectedLabels.length > 0
    ? (selectedLabels[0]?.label ?? "")
    : "";

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Input Area */}
      <div
        onClick={() => {
          if (!isOpen) setIsOpen(true);
          inputRef.current?.focus();
        }}
        className={`flex flex-wrap items-center gap-1.5 w-full px-3 py-2 bg-white border rounded-md transition-colors min-h-[42px]
          ${disabled ? "cursor-not-allowed opacity-60" : "cursor-text"}
          ${error ? "border-[#D92D20]" : "border-[#E4E6EB]"}
          ${isOpen ? "ring-2 ring-[#0866FF] border-[#0866FF]" : ""}
        `}
      >
        {/* Multi-select Chips */}
        {multiple && selectedLabels.map((opt) => (
          <span key={opt.value} className="flex items-center gap-1 px-2 py-0.5 bg-[#F2F4F7] text-[#171717] rounded text-xs font-medium">
            {opt.label}
            <button
              type="button"
              onClick={(e) => handleRemove(opt.value, e)}
              aria-label={`Remove ${opt.label}`}
              className="text-[#65676B] hover:text-[#171717]"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </span>
        ))}

        {/* Text Input */}
        <input
          ref={inputRef}
          disabled={disabled}
          id={uniqueId}
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
            setFocusedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={isOpen ? searchPlaceholder : multiple ? placeholder : (displayValue || placeholder)}
          className="flex-1 min-w-[80px] bg-transparent border-none outline-none text-sm text-[#171717] placeholder-[#65676B]"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${uniqueId}-listbox` : undefined}
          aria-activedescendant={focusedIndex >= 0 ? `${uniqueId}-opt-${focusedIndex}` : undefined}
          aria-invalid={!!error}
          autoComplete="off"
        />

        {/* Clear / Dropdown Icons */}
        <div className="flex items-center gap-1 ml-auto">
          {clearable && selectedLabels.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selection"
              className="p-1 text-[#65676B] hover:text-[#171717] rounded-full hover:bg-[#F2F4F7]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
          <svg className={`w-5 h-5 text-[#65676B] pointer-events-none transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
          </svg>
        </div>
      </div>

      {error && <p className="mt-1 text-xs text-[#D92D20]">{error}</p>}

      {/* Dropdown List */}
      {isOpen && (
        <div
          id={`${uniqueId}-listbox`}
          ref={listRef}
          role="listbox"
          aria-label="Options"
          className="absolute z-50 w-full mt-1 max-h-60 overflow-y-auto bg-white border border-[#E4E6EB] rounded-md shadow-lg py-1 animate-in fade-in zoom-in-95 motion-reduce:transition-none"
        >
          {flatOptions.length === 0 ? (
            <div className="px-3 py-4 text-sm text-[#65676B] text-center">{emptyMessage}</div>
          ) : (
            Object.entries(groupedOptions).map(([groupName, groupOpts]) => (
              <div key={groupName} role="group" aria-labelledby={`${uniqueId}-group-${groupName}`}>
                <div id={`${uniqueId}-group-${groupName}`} className="px-3 py-1.5 text-xs font-semibold text-[#65676B] uppercase tracking-wider">
                  {groupName}
                </div>
                {groupOpts.map((opt) => {
                  const globalIndex = flatOptions.indexOf(opt);
                  const isFocused = globalIndex === focusedIndex;
                  const selected = isSelected(opt.value);

                  return (
                    <div
                      key={opt.value}
                      id={`${uniqueId}-opt-${globalIndex}`}
                      role="option"
                      aria-selected={selected}
                      aria-disabled={opt.disabled}
                      onClick={() => handleSelect(opt)}
                      onMouseEnter={() => !opt.disabled && setFocusedIndex(globalIndex)}
                      className={`flex items-start gap-3 px-3 py-2 text-sm transition-colors
                        ${opt.disabled ? "opacity-50 cursor-not-allowed text-[#65676B]" : "cursor-pointer text-[#171717]"}
                        ${isFocused && !opt.disabled ? "bg-[#F2F4F7]" : ""}
                        ${selected ? "font-medium" : ""}
                      `}
                    >
                      {multiple && (
                        <div className={`mt-0.5 w-4 h-4 border rounded flex items-center justify-center shrink-0
                          ${selected ? "bg-[#0866FF] border-[#0866FF]" : "border-[#65676B]"}
                        `}>
                          {selected && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                        </div>
                      )}
                      
                      {opt.icon && <span className="shrink-0 mt-0.5">{opt.icon}</span>}
                      
                      <div className="flex-1 overflow-hidden">
                        <div className="truncate">{opt.label}</div>
                        {opt.description && <div className="text-xs text-[#65676B] truncate">{opt.description}</div>}
                      </div>

                      {!multiple && selected && (
                        <svg className="w-4 h-4 text-[#0866FF] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}