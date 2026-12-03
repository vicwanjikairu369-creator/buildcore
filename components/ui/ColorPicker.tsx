"use client";

import React, { useState, useEffect, useId } from "react";

// --- Types ---
type ColorPickerProps = {
  /** Controlled HEX value (e.g., "#0866FF") */
  value: string;
  /** Callback fired with a valid, normalized HEX value */
  onChange: (hex: string) => void;
  /** Label text */
  label?: string;
  /** Helper text below the input */
  description?: string;
  /** Disable interaction */
  disabled?: boolean;
  /** Optional preset colors shown as chips */
  presets?: string[];
  /** Optional forbidden colors (for brand protection) */
  forbiddenColors?: string[];
  /** Custom class for the wrapper */
  className?: string;
};

// --- HEX utilities ---
const HEX_REGEX_6 = /^#?[0-9a-fA-F]{6}$/;
const HEX_REGEX_3 = /^#?[0-9a-fA-F]{3}$/;

/** Normalize user input to "#RRGGBB" if valid, else return null */
const normalizeHex = (input: string): string | null => {
  const trimmed = input.trim();
  if (HEX_REGEX_6.test(trimmed)) {
    const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
    return withHash.toUpperCase();
  }
  if (HEX_REGEX_3.test(trimmed)) {
    const clean = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
    const expanded = clean
      .split("")
      .map((c) => c + c)
      .join("");
    return `#${expanded}`.toUpperCase();
  }
  return null;
};

/** Compare two hex colors ignoring case */
const sameColor = (a: string, b: string): boolean =>
  a.toUpperCase() === b.toUpperCase();

export function ColorPicker({
  value,
  onChange,
  label,
  description,
  disabled = false,
  presets,
  forbiddenColors,
  className = "",
}: ColorPickerProps) {
  const uniqueId = useId();
  const [draft, setDraft] = useState(value);
  const [localError, setLocalError] = useState<string | null>(null);

  // Sync draft when value prop changes externally
  useEffect(() => {
    setDraft(value);
    setLocalError(null);
  }, [value]);

  // --- Handle typing in the hex input ---
  const handleDraftChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);

    // Don't validate empty input (user is clearing to retype)
    if (raw.trim() === "") {
      setLocalError(null);
      return;
    }

    const normalized = normalizeHex(raw);
    if (normalized) {
      setLocalError(null);
      // Only emit if actually different from current value
      if (!sameColor(normalized, value)) {
        onChange(normalized);
      }
    } else {
      setLocalError("Enter a valid HEX color (e.g. #0866FF)");
    }
  };

  // --- Handle native color input ---
  const handleColorInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newHex = e.target.value.toUpperCase();
    setDraft(newHex);
    setLocalError(null);
    if (!sameColor(newHex, value)) {
      onChange(newHex);
    }
  };

  // --- Handle preset click ---
  const handlePresetClick = (preset: string) => {
    if (disabled) return;
    const normalized = normalizeHex(preset);
    if (!normalized) return;
    setDraft(normalized);
    setLocalError(null);
    if (!sameColor(normalized, value)) {
      onChange(normalized);
    }
  };

  // --- Check forbidden ---
  const isForbidden = forbiddenColors
    ? forbiddenColors.some((c) => sameColor(c, value))
    : false;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={uniqueId} className="block text-sm font-medium text-[#171717] mb-1.5">
          {label}
        </label>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Swatch + Hex input row */}
      <div className="flex items-stretch gap-2">
        {/* Native color input (styled as swatch) */}
        <div className="relative shrink-0">
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(draft) ? draft : value}
            onChange={handleColorInputChange}
            disabled={disabled}
            aria-label="Pick a color"
            className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />
          <div
            className={`w-11 h-11 rounded-md border-2 border-[#E4E6EB] transition-colors ${
              disabled ? "opacity-50" : "hover:border-[#0866FF]"
            }`}
            style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(draft) ? draft : value }}
            aria-hidden="true"
          />
        </div>

        {/* Hex input */}
        <div className="flex-1 min-w-0">
          <input
            id={uniqueId}
            type="text"
            value={draft}
            onChange={handleDraftChange}
            disabled={disabled}
            placeholder="#0866FF"
            maxLength={7}
            aria-invalid={!!localError}
            aria-describedby={localError ? `${uniqueId}-error` : undefined}
            className={`w-full h-11 px-3 text-sm font-mono bg-white border rounded-md uppercase tracking-wide
              ${localError ? "border-[#D92D20] focus:ring-[#D92D20]" : "border-[#E4E6EB] focus:ring-[#0866FF] focus:border-[#0866FF]"}
              ${disabled ? "bg-[#F2F4F7] opacity-60 cursor-not-allowed" : ""}
              focus:outline-none focus:ring-2 focus:ring-offset-0 transition-colors
            `}
          />
        </div>
      </div>

      {/* Error message */}
      {localError && (
        <p id={`${uniqueId}-error`} className="mt-1.5 text-xs text-[#D92D20]">
          {localError}
        </p>
      )}

      {/* Forbidden color warning */}
      {isForbidden && !localError && (
        <p className="mt-1.5 text-xs text-[#D92D20]">
          This color is not permitted in BuildCore.
        </p>
      )}

      {/* Presets */}
      {presets && presets.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-medium text-[#65676B] mb-1.5">Presets</p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const normalized = normalizeHex(preset);
              if (!normalized) return null;
              const isSelected = sameColor(normalized, value);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  disabled={disabled}
                  aria-label={`Select ${normalized}`}
                  aria-pressed={isSelected}
                  className={`relative w-7 h-7 rounded-md border-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1
                    ${isSelected ? "border-[#0866FF] ring-1 ring-[#0866FF] ring-offset-1" : "border-[#E4E6EB] hover:border-[#65676B]"}
                    ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
                  `}
                  style={{ backgroundColor: normalized }}
                >
                  {isSelected && (
                    <svg
                      className={`absolute inset-0 m-auto w-3.5 h-3.5 ${
                        // Use dark checkmark on light colors, white on dark
                        ["#FFFFFF", "#F2F4F7", "#E6A23C"].includes(normalized)
                          ? "text-[#171717]"
                          : "text-white"
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={3}
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}