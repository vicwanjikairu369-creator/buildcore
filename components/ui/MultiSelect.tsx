"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  useId,
} from "react";

// --- Types ---
export type MultiSelectOption = {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  group?: string;
};

type MultiSelectProps = {
  options: MultiSelectOption[];
  /** Controlled selected values */
  value?: string[];
  /** Uncontrolled default values */
  defaultValue?: string[];
  /** Callback fired when selection changes */
  onChange?: (value: string[]) => void;
  /** Label for the input */
  label?: string;
  /** Helper text below the label */
  description?: string;
  /** Error message */
  error?: string;
  /** Required field indicator */
  required?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Text shown when search yields no results */
  emptyMessage?: string;
  /** Maximum number of selections allowed */
  max?: number;
  /** Disable the entire component */
  disabled?: boolean;
  /** Custom filter function */
  customFilter?: (option: MultiSelectOption, query: string) => boolean;
  /** Custom CSS classes */
  className?: string;
};

export function MultiSelect({
  options,
  value: controlledValue,
  defaultValue = [],
  onChange,
  label,
  description,
  error,
  required = false,
  placeholder = "Select options...",
  emptyMessage = "No options found.",
  max,
  disabled = false,
  customFilter,
  className = "",
}: MultiSelectProps) {
  // --- State ---
  const [internalValue, setInternalValue] = useState<string[]>(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const uniqueId = useId();

  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;

  const isMaxReached = max !== undefined && currentValue.length >= max;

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

  // Grouping (optional based on data)
  const groupedOptions = useMemo(() => {
    const groups: Record<string, MultiSelectOption[]> = {};
    filteredOptions.forEach((opt) => {
      const group = opt.group || "General";
      if (!groups[group]) groups[group] = [];
      groups[group].push(opt);
    });
    return groups;
  }, [filteredOptions]);

  const flatOptions = useMemo(
    () => Object.values(groupedOptions).flat(),
    [groupedOptions]
  );

  // --- Handlers ---
  const handleSelect = (option: MultiSelectOption) => {
    if (option.disabled || disabled) return;

    const isAlreadySelected = currentValue.includes(option.value);

    if (isAlreadySelected) {
      // Remove if already selected (toggle behavior)
      const newValue = currentValue.filter((v) => v !== option.value);
      if (!isControlled) setInternalValue(newValue);
      onChange?.(newValue);
    } else {
      // Add if not selected and max not reached
      if (isMaxReached) return;
      const newValue = [...currentValue, option.value];
      if (!isControlled) setInternalValue(newValue);
      onChange?.(newValue);
    }

    setSearch("");
    inputRef.current?.focus();
  };

  const handleRemove = (valToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    const newValue = currentValue.filter((v) => v !== valToRemove);
    if (!isControlled) setInternalValue(newValue);
    onChange?.(newValue);
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (!isControlled) setInternalValue([]);
    onChange?.([]);
    setSearch("");
    inputRef.current?.focus();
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

  // Reset focused index when opening or filtering
  useEffect(() => {
    if (isOpen) {
      setFocusedIndex(flatOptions.length > 0 ? 0 : -1);
    } else {
      setSearch("");
      setFocusedIndex(-1);
    }
  }, [isOpen, search]);

  // Scroll focused item into view
  useEffect(() => {
    if (isOpen && focusedIndex >= 0) {
      const el = document.getElementById(`${uniqueId}-opt-${focusedIndex}`);
      el?.scrollIntoView({ block: "nearest" });
    }
  }, [focusedIndex, isOpen, uniqueId]);

  // --- Keyboard Navigation ---
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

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
        if (focusedIndex >= 0 && flatOptions[focusedIndex]) {
          handleSelect(flatOptions[focusedIndex]);
        }
        break;
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        inputRef.current?.focus();
        break;
      case "Backspace":
        if (!search && currentValue.length > 0) {
          const newValue = [...currentValue];
          newValue.pop();
          if (!isControlled) setInternalValue(newValue);
          onChange?.(newValue);
        }
        break;
    }
  };

  // --- Render Helpers ---
  const selectedLabels = options.filter((o) => currentValue.includes(o.value));

  const baseStyles = "w-full flex flex-wrap items-center gap-1.5 px-3 py-2 bg-white border rounded-md transition-colors min-h-[42px]";
  const stateStyles = disabled
    ? "bg-[#F2F4F7] cursor-not-allowed opacity-60 border-[#E4E6EB]"
    : error
    ? "border-[#D92D20]"
    : isOpen
    ? "ring-2 ring-[#0866FF] border-[#0866FF]"
    : "border-[#E4E6EB] hover:border-[#65676B]";

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Label */}
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label} {required && <span className="text-[#D92D20]">*</span>}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Input Wrapper */}
      <div
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
        className={`${baseStyles} ${stateStyles}`}
      >
        {/* Selected Chips */}
        {selectedLabels.map((opt) => (
          <span
            key={opt.value}
            className="flex items-center gap-1 px-2 py-0.5 bg-[#F2F4F7] text-[#171717] rounded text-xs font-medium max-w-full"
          >
            <span className="truncate">{opt.label}</span>
            {!disabled && (
              <button
                type="button"
                onClick={(e) => handleRemove(opt.value, e)}
                aria-label={`Remove ${opt.label}`}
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
        <input
          ref={inputRef}
          id={uniqueId}
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={
            selectedLabels.length === 0 ? placeholder : isMaxReached ? "Maximum reached" : "Add more..."
          }
          className={`flex-1 min-w-[80px] bg-transparent border-none outline-none text-sm text-[#171717] placeholder-[#65676B] ${
            disabled ? "cursor-not-allowed" : ""
          }`}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${uniqueId}-listbox` : undefined}
          aria-activedescendant={focusedIndex >= 0 ? `${uniqueId}-opt-${focusedIndex}` : undefined}
          aria-invalid={!!error}
          aria-required={required}
          autoComplete="off"
        />

        {/* Clear All Button */}
        {currentValue.length > 0 && !disabled && (
          <button
            type="button"
            onClick={handleClearAll}
            aria-label="Clear all selections"
            className="p-1 ml-auto text-[#65676B] hover:text-[#171717] rounded-full hover:bg-[#F2F4F7] shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        
        {/* Dropdown Arrow */}
        <svg
          className={`w-5 h-5 text-[#65676B] pointer-events-none shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
        </svg>
      </div>

      {/* Error Message */}
      {error && <p className="mt-1 text-xs text-[#D92D20]">{error}</p>}

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          id={`${uniqueId}-listbox`}
          role="listbox"
          aria-label="Options"
          className="absolute z-50 w-full mt-1 max-h-60 overflow-y-auto bg-white border border-[#E4E6EB] rounded-md shadow-lg py-1 animate-in fade-in zoom-in-95 motion-reduce:transition-none"
        >
          {flatOptions.length === 0 ? (
            <div className="px-3 py-4 text-sm text-[#65676B] text-center">{emptyMessage}</div>
          ) : (
            Object.entries(groupedOptions).map(([groupName, groupOpts]) => (
              <div key={groupName} role="group" aria-labelledby={`${uniqueId}-group-${groupName}`}>
                <div
                  id={`${uniqueId}-group-${groupName}`}
                  className="px-3 py-1.5 text-xs font-semibold text-[#65676B] uppercase tracking-wider"
                >
                  {groupName}
                </div>
                {groupOpts.map((opt) => {
                  const globalIndex = flatOptions.indexOf(opt);
                  const isFocused = globalIndex === focusedIndex;
                  const selected = currentValue.includes(opt.value);
                  const isOptionDisabled = opt.disabled || (isMaxReached && !selected);

                  return (
                    <div
                      key={opt.value}
                      id={`${uniqueId}-opt-${globalIndex}`}
                      role="option"
                      aria-selected={selected}
                      aria-disabled={isOptionDisabled}
                      onClick={() => handleSelect(opt)}
                      onMouseEnter={() => !isOptionDisabled && setFocusedIndex(globalIndex)}
                      className={`flex items-start gap-3 px-3 py-2 text-sm transition-colors
                        ${isOptionDisabled ? "opacity-50 cursor-not-allowed text-[#65676B]" : "cursor-pointer text-[#171717]"}
                        ${isFocused && !isOptionDisabled ? "bg-[#F2F4F7]" : ""}
                        ${selected ? "font-medium" : ""}
                      `}
                    >
                      {/* Checkbox indicator */}
                      <div
                        className={`mt-0.5 w-4 h-4 border rounded flex items-center justify-center shrink-0
                          ${selected ? "bg-[#0866FF] border-[#0866FF]" : "border-[#65676B]"}
                        `}
                      >
                        {selected && (
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>

                      {opt.icon && <span className="shrink-0 mt-0.5">{opt.icon}</span>}

                      <div className="flex-1 overflow-hidden">
                        <div className="truncate">{opt.label}</div>
                        {opt.description && (
                          <div className="text-xs text-[#65676B] truncate">{opt.description}</div>
                        )}
                      </div>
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