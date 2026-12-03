"use client";

import React, { useId, useMemo } from "react";

type SliderSize = "sm" | "md" | "lg";

type SingleSliderProps = {
  mode?: "single";
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  description?: string;
  size?: SliderSize;
  disabled?: boolean;
  showValue?: boolean;
  minLabel?: string;
  maxLabel?: string;
  formatValue?: (value: number) => string;
  unit?: string;
  className?: string;
};

type RangeSliderProps = {
  mode: "range";
  value?: [number, number];
  defaultValue?: [number, number];
  onChange?: (value: [number, number]) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  description?: string;
  size?: SliderSize;
  disabled?: boolean;
  showValue?: boolean;
  minLabel?: string;
  maxLabel?: string;
  formatValue?: (value: number) => string;
  unit?: string;
  className?: string;
};

type SliderProps = SingleSliderProps | RangeSliderProps;

// --- Helpers ---
const clamp = (val: number, min: number, max: number) => Math.min(Math.max(val, min), max);

const snapToStep = (val: number, min: number, step: number) => {
  return Math.round((val - min) / step) * step + min;
};

export function Slider(props: SliderProps) {
  const {
    mode = "single",
    min = 0,
    max = 100,
    step = 1,
    label,
    description,
    size = "md",
    disabled = false,
    showValue = true,
    minLabel,
    maxLabel,
    formatValue,
    unit,
    className = "",
  } = props;

  const uniqueId = useId();

  // --- Size Config ---
  const sizeConfig = {
    sm: { track: "h-1", thumb: "slider-thumb-sm" },
    md: { track: "h-1.5", thumb: "slider-thumb-md" },
    lg: { track: "h-2", thumb: "slider-thumb-lg" },
  };

  const currentSize = sizeConfig[size];

  // --- Validation ---
  const safeMin = Math.min(min, max);
  const safeMax = Math.max(min, max);
  const safeStep = Math.max(step, 0.0001);
  const range = safeMax - safeMin;

  // --- Format helper ---
  const format = useMemo(() => {
    return (val: number) => {
      const base = formatValue ? formatValue(val) : String(val);
      return unit ? `${base} ${unit}` : base;
    };
  }, [formatValue, unit]);

  // --- Render Single Mode ---
  if (mode === "single") {
    const singleProps = props as SingleSliderProps;
    const rawValue = singleProps.value ?? singleProps.defaultValue ?? safeMin;
    const safeValue = clamp(snapToStep(rawValue, safeMin, safeStep), safeMin, safeMax);
    const percent = ((safeValue - safeMin) / range) * 100;

    return (
      <div className={`w-full ${className}`}>
        {/* Header: Label + Value */}
        {(label || showValue) && (
          <div className="flex items-center justify-between mb-2">
            {label && (
              <label htmlFor={uniqueId} className="text-sm font-medium text-[#171717]">
                {label}
              </label>
            )}
            {showValue && (
              <span className="text-sm font-semibold text-[#0866FF] tabular-nums">
                {format(safeValue)}
              </span>
            )}
          </div>
        )}
        {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

        {/* Native Input (visually hidden but accessible) */}
        <div className="relative w-full py-2">
          <div className={`relative w-full ${currentSize.track} bg-[#F2F4F7] rounded-full overflow-hidden pointer-events-none`}>
            <div
              className="absolute top-0 left-0 h-full bg-[#0866FF] transition-all duration-100 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <input
            id={uniqueId}
            type="range"
            min={safeMin}
            max={safeMax}
            step={safeStep}
            value={safeValue}
            disabled={disabled}
            onChange={(e) => {
              const next = clamp(snapToStep(Number(e.target.value), safeMin, safeStep), safeMin, safeMax);
              singleProps.onChange?.(next);
            }}
            className={`slider-input absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed ${currentSize.thumb}`}
            aria-valuemin={safeMin}
            aria-valuemax={safeMax}
            aria-valuenow={safeValue}
            aria-valuetext={format(safeValue)}
            style={{
              // Visible thumb positioning via CSS custom prop (defined below)
              ["--thumb-position" as string]: `${percent}%`,
            }}
          />
          {/* Visual Thumb */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white border-2 border-[#0866FF] shadow-sm pointer-events-none transition-all duration-100 motion-reduce:transition-none
              ${size === "sm" ? "w-3.5 h-3.5" : size === "md" ? "w-4 h-4" : "w-5 h-5"}
              ${disabled ? "opacity-50" : ""}
            `}
            style={{ left: `${percent}%` }}
            aria-hidden="true"
          />
        </div>

        {/* Min / Max labels */}
        {(minLabel || maxLabel) && (
          <div className="flex justify-between mt-1 text-xs text-[#65676B]">
            <span>{minLabel ?? format(safeMin)}</span>
            <span>{maxLabel ?? format(safeMax)}</span>
          </div>
        )}
      </div>
    );
  }

  // --- Render Range Mode ---
  const rangeProps = props as RangeSliderProps;
  const rawValue = rangeProps.value ?? rangeProps.defaultValue ?? [safeMin, safeMax];
  const safeLow = clamp(snapToStep(rawValue[0], safeMin, safeStep), safeMin, safeMax);
  const safeHigh = clamp(snapToStep(rawValue[1], safeMin, safeStep), safeMin, safeMax);

  const lowPercent = ((safeLow - safeMin) / range) * 100;
  const highPercent = ((safeHigh - safeMin) / range) * 100;

  const handleLowChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    // Prevent crossing
    if (next <= safeHigh) {
      rangeProps.onChange?.([next, safeHigh]);
    }
  };

  const handleHighChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    // Prevent crossing
    if (next >= safeLow) {
      rangeProps.onChange?.([safeLow, next]);
    }
  };

  return (
    <div className={`w-full ${className}`}>
      {/* Header */}
      {(label || showValue) && (
        <div className="flex items-center justify-between mb-2">
          {label && <span className="text-sm font-medium text-[#171717]">{label}</span>}
          {showValue && (
            <span className="text-sm font-semibold text-[#0866FF] tabular-nums">
              {format(safeLow)} – {format(safeHigh)}
            </span>
          )}
        </div>
      )}
      {description && <p className="text-xs text-[#65676B] mb-2">{description}</p>}

      {/* Dual-Handle Slider */}
      <div className="relative w-full py-2">
        {/* Track */}
        <div className={`relative w-full ${currentSize.track} bg-[#F2F4F7] rounded-full pointer-events-none`}>
          {/* Active Fill */}
          <div
            className="absolute top-0 h-full bg-[#0866FF] transition-all duration-100 motion-reduce:transition-none"
            style={{ left: `${lowPercent}%`, width: `${highPercent - lowPercent}%` }}
          />
        </div>

        {/* Low Handle Input */}
        <input
          type="range"
          min={safeMin}
          max={safeMax}
          step={safeStep}
          value={safeLow}
          disabled={disabled}
          onChange={handleLowChange}
          aria-label={`${label || "Range"} minimum`}
          aria-valuemin={safeMin}
          aria-valuemax={safeHigh}
          aria-valuenow={safeLow}
          aria-valuetext={format(safeLow)}
          className="slider-input absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          style={{ zIndex: lowPercent > highPercent - 10 ? 4 : 3 }}
        />

        {/* High Handle Input */}
        <input
          type="range"
          min={safeMin}
          max={safeMax}
          step={safeStep}
          value={safeHigh}
          disabled={disabled}
          onChange={handleHighChange}
          aria-label={`${label || "Range"} maximum`}
          aria-valuemin={safeLow}
          aria-valuemax={safeMax}
          aria-valuenow={safeHigh}
          aria-valuetext={format(safeHigh)}
          className="slider-input absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          style={{ zIndex: 3 }}
        />

        {/* Visual Thumbs */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white border-2 border-[#0866FF] shadow-sm pointer-events-none transition-all duration-100 motion-reduce:transition-none
            ${size === "sm" ? "w-3.5 h-3.5" : size === "md" ? "w-4 h-4" : "w-5 h-5"}
            ${disabled ? "opacity-50" : ""}
          `}
          style={{ left: `${lowPercent}%`, zIndex: 5 }}
          aria-hidden="true"
        />
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white border-2 border-[#0866FF] shadow-sm pointer-events-none transition-all duration-100 motion-reduce:transition-none
            ${size === "sm" ? "w-3.5 h-3.5" : size === "md" ? "w-4 h-4" : "w-5 h-5"}
            ${disabled ? "opacity-50" : ""}
          `}
          style={{ left: `${highPercent}%`, zIndex: 5 }}
          aria-hidden="true"
        />
      </div>

      {/* Min / Max labels */}
      {(minLabel || maxLabel) && (
        <div className="flex justify-between mt-1 text-xs text-[#65676B]">
          <span>{minLabel ?? format(safeMin)}</span>
          <span>{maxLabel ?? format(safeMax)}</span>
        </div>
      )}
    </div>
  );
}