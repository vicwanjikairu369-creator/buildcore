"use client";

import React, { useState, useMemo, useId } from "react";
import { Combobox, ComboboxOption } from "./Combobox";
import { MultiSelect, MultiSelectOption } from "./MultiSelect";
import { Drawer } from "./Drawer";

// --- Types ---
export type FilterOption = { value: string; label: string; disabled?: boolean };

type BaseFilterDefinition = {
  id: string;
  label: string;
  options: FilterOption[];
  disabled?: boolean;
};

type SelectFilterDefinition = BaseFilterDefinition & {
  type: "select";
};

type MultiSelectFilterDefinition = BaseFilterDefinition & {
  type: "multiselect";
};

export type FilterDefinition = SelectFilterDefinition | MultiSelectFilterDefinition;

export type FilterValues = Record<string, string | string[]>;

type FilterBarProps = {
  /** Filter definitions */
  filters: FilterDefinition[];
  /** Controlled filter values */
  values: FilterValues;
  /** Callback fired when a filter value changes */
  onChange: (newValues: FilterValues) => void;
  /** Optional callback fired when the user clicks "Apply" */
  onApply?: (values: FilterValues) => void;
  /** Optional callback fired when the user clicks "Reset" */
  onReset?: () => void;
  /** Optional count to display near the apply button */
  resultCount?: number;
  /** Show the Apply and Reset buttons */
  showActions?: boolean;
  /** Custom CSS classes */
  className?: string;
};

export function FilterBar({
  filters,
  values,
  onChange,
  onApply,
  onReset,
  resultCount,
  showActions = true,
  className = "",
}: FilterBarProps) {
  // --- State ---
  // Local staged values used if `onApply` is provided
  const [stagedValues, setStagedValues] = useState<FilterValues>(values);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const uniqueId = useId();

  const isStagedMode = !!onApply;
  const activeValues = isStagedMode ? stagedValues : values;

  // --- Handlers ---
  const handleValueChange = (filterId: string, newValue: string | string[]) => {
    const newValues = { ...activeValues, [filterId]: newValue };
    
    if (isStagedMode) {
      setStagedValues(newValues);
    } else {
      onChange(newValues);
    }
  };

  const handleApply = () => {
    onApply?.(activeValues);
    setIsMobileDrawerOpen(false);
  };

  const handleReset = () => {
    const emptyValues = filters.reduce((acc, f) => {
      acc[f.id] = f.type === "multiselect" ? [] : "";
      return acc;
    }, {} as FilterValues);
    
    if (isStagedMode) setStagedValues(emptyValues);
    else onChange(emptyValues);

    onReset?.();
  };

  // --- Active Chips Logic ---
  const activeChips = useMemo(() => {
    const chips: { filterId: string; filterLabel: string; value: string; optionLabel: string }[] = [];
    
    filters.forEach((filter) => {
      const val = activeValues[filter.id];
      if (!val) return;

      if (filter.type === "select" && typeof val === "string" && val) {
        const opt = filter.options.find((o) => o.value === val);
        if (opt) {
          chips.push({ filterId: filter.id, filterLabel: filter.label, value: val, optionLabel: opt.label });
        }
      }

      if (filter.type === "multiselect" && Array.isArray(val)) {
        val.forEach((v) => {
          const opt = filter.options.find((o) => o.value === v);
          if (opt) {
            chips.push({ filterId: filter.id, filterLabel: filter.label, value: v, optionLabel: opt.label });
          }
        });
      }
    });
    return chips;
  }, [filters, activeValues]);

  const removeChip = (filterId: string, valueToRemove: string) => {
    const filter = filters.find((f) => f.id === filterId);
    if (!filter) return;

    const currentVal = activeValues[filterId];
    let newValue: string | string[];

    if (filter.type === "select") {
      newValue = "";
    } else {
      newValue = (currentVal as string[]).filter((v) => v !== valueToRemove);
    }

    handleValueChange(filterId, newValue);
  };

  // --- Render Helpers ---
  const renderFilterControl = (filter: FilterDefinition, inDrawer = false) => {
    const value = activeValues[filter.id];

    if (filter.type === "select") {
      const options: ComboboxOption[] = filter.options.map((o) => ({
        value: o.value,
        label: o.label,
        disabled: o.disabled,
      }));

      return (
        <Combobox
          key={filter.id}
          label={inDrawer ? filter.label : undefined}
          placeholder={filter.label}
          options={options}
          value={value as string}
          onChange={(v) => handleValueChange(filter.id, v as string)}
          disabled={filter.disabled}
          clearable
        />
      );
    }

    if (filter.type === "multiselect") {
      const options: MultiSelectOption[] = filter.options.map((o) => ({
        value: o.value,
        label: o.label,
        disabled: o.disabled,
      }));

      return (
        <MultiSelect
          key={filter.id}
          label={inDrawer ? filter.label : undefined}
          placeholder={filter.label}
          options={options}
          value={value as string[]}
          onChange={(v) => handleValueChange(filter.id, v)}
          disabled={filter.disabled}
        />
      );
    }

    return null;
  };

  const hasActiveFilters = activeChips.length > 0;

  return (
    <div className={`w-full bg-white border-b border-[#E4E6EB] pb-3 ${className}`}>
      {/* Desktop Layout */}
      <div className="hidden md:flex items-start gap-3 flex-wrap">
        {filters.map((f) => (
          <div key={f.id} className="w-56">
            {renderFilterControl(f)}
          </div>
        ))}

        {showActions && (
          <div className="flex items-center gap-2 ml-auto pt-1">
            {hasActiveFilters && (
              <button
                onClick={handleReset}
                className="px-3 py-2 text-sm font-medium text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] rounded-md transition-colors"
              >
                Reset
              </button>
            )}
            {isStagedMode && (
              <button
                onClick={handleApply}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0866FF] hover:bg-blue-600 rounded-md transition-colors flex items-center gap-2"
              >
                Apply
                {resultCount !== undefined && (
                  <span className="bg-white/20 px-1.5 py-0.5 rounded text-xs">{resultCount}</span>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mobile Trigger */}
      <div className="md:hidden flex items-center justify-between gap-3">
        <button
          onClick={() => setIsMobileDrawerOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 border border-[#E4E6EB] rounded-md text-sm font-medium text-[#171717] bg-white w-full justify-center"
        >
          <svg className="w-4 h-4 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          Filters
          {hasActiveFilters && (
            <span className="bg-[#0866FF] text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px]">
              {activeChips.length}
            </span>
          )}
        </button>
      </div>

      {/* Active Chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2 mt-3 px-1">
          {activeChips.map((chip) => (
            <span
              key={`${chip.filterId}-${chip.value}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F2F4F7] text-[#171717] rounded text-xs font-medium"
            >
              <span className="text-[#65676B]">{chip.filterLabel}:</span>
              {chip.optionLabel}
              <button
                onClick={() => removeChip(chip.filterId, chip.value)}
                aria-label={`Remove ${chip.filterLabel} ${chip.optionLabel}`}
                className="text-[#65676B] hover:text-[#171717] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded-sm"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Mobile Drawer */}
      <Drawer
        open={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
        placement="bottom"
        size="lg"
        title="Filters"
        footer={
          <div className="flex gap-3">
            <button
              onClick={handleReset}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-[#65676B] bg-[#F2F4F7] hover:bg-[#E4E6EB] rounded-md"
            >
              Reset
            </button>
            <button
              onClick={() => {
                if (isStagedMode) handleApply();
                else setIsMobileDrawerOpen(false);
              }}
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-[#0866FF] hover:bg-blue-600 rounded-md"
            >
              {isStagedMode ? "Apply Filters" : "Done"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {filters.map((f) => (
            <div key={f.id}>{renderFilterControl(f, true)}</div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}