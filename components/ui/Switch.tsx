"use client";

import React, { useState, useId } from "react";

type SwitchSize = "sm" | "md" | "lg";

type SwitchProps = {
  /** Controlled checked state */
  checked?: boolean;
  /** Uncontrolled default state */
  defaultChecked?: boolean;
  /** Callback fired when the switch is toggled */
  onChange?: (checked: boolean) => void;
  /** Visible label */
  label?: string;
  /** Optional description rendered below the label */
  description?: string;
  /** Hide the visible label (aria-label becomes required) */
  hideLabel?: boolean;
  /** Accessibility label if no visible label is provided */
  ariaLabel?: string;
  /** Size of the switch */
  size?: SwitchSize;
  /** Disabled state */
  disabled?: boolean;
  /** Name attribute for form submission */
  name?: string;
  /** Value submitted with the form when checked (default: "on") */
  value?: string;
  /** Required field indicator */
  required?: boolean;
  /** Custom CSS classes on the outer wrapper */
  className?: string;
};

export function Switch({
  checked: controlledChecked,
  defaultChecked = false,
  onChange,
  label,
  description,
  hideLabel = false,
  ariaLabel,
  size = "md",
  disabled = false,
  name,
  value = "on",
  required = false,
  className = "",
}: SwitchProps) {
  // --- State ---
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const uniqueId = useId();
  const labelId = `${uniqueId}-label`;
  const descriptionId = `${uniqueId}-desc`;

  const isControlled = controlledChecked !== undefined;
  const isChecked = isControlled ? controlledChecked : internalChecked;

  // --- Handlers ---
  const toggle = () => {
    if (disabled) return;
    const newChecked = !isChecked;
    if (!isControlled) setInternalChecked(newChecked);
    onChange?.(newChecked);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    // Button handles Space and Enter natively via onClick. 
    // This is a safeguard to prevent scrolling on Space.
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      toggle();
    }
  };

  // --- Size Config ---
  const sizeConfig = {
    sm: { 
      track: "w-8 h-4", 
      thumb: "w-3 h-3", 
      translate: "translate-x-4", 
      labelText: "text-xs", 
      descText: "text-[10px]" 
    },
    md: { 
      track: "w-11 h-6", 
      thumb: "w-4 h-4", 
      translate: "translate-x-5", 
      labelText: "text-sm", 
      descText: "text-xs" 
    },
    lg: { 
      track: "w-14 h-7", 
      thumb: "w-5 h-5", 
      translate: "translate-x-7", 
      labelText: "text-base", 
      descText: "text-sm" 
    },
  };

  const currentSize = sizeConfig[size];

  // --- Layout ---
  const hasDescription = !!description;

  const control = (
    <button
      type="button"
      role="switch"
      id={uniqueId}
      aria-checked={isChecked}
      aria-required={required}
      aria-label={hideLabel ? ariaLabel : undefined}
      aria-labelledby={!hideLabel && label ? labelId : undefined}
      aria-describedby={hasDescription ? descriptionId : undefined}
      aria-disabled={disabled}
      disabled={disabled}
      onClick={toggle}
      onKeyDown={handleKeyDown}
      className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2
        ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}
        ${isChecked ? "bg-[#0866FF]" : "bg-[#E4E6EB]"}
        ${currentSize.track}
      `}
    >
      <span
        className={`inline-block transform rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out motion-reduce:transition-none
          ${isChecked ? currentSize.translate : "translate-x-1"}
          ${currentSize.thumb}
        `}
      />
    </button>
  );

  return (
    <div className={`${className}`}>
      {hasDescription ? (
        // Settings row layout (label + description on left, switch on right)
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            {label && !hideLabel && (
              <label 
                id={labelId} 
                htmlFor={uniqueId} 
                className={`block font-medium text-[#171717] cursor-pointer ${currentSize.labelText}`}
              >
                {label} {required && <span className="text-[#D92D20]">*</span>}
              </label>
            )}
            <p id={descriptionId} className={`text-[#65676B] ${currentSize.descText} ${label ? "mt-0.5" : ""}`}>
              {description}
            </p>
          </div>
          {control}
        </div>
      ) : (
        // Inline layout (label beside switch)
        <div className="flex items-center gap-3">
          {control}
          {label && !hideLabel && (
            <label 
              id={labelId} 
              htmlFor={uniqueId} 
              className={`font-medium text-[#171717] cursor-pointer ${currentSize.labelText} ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {label} {required && <span className="text-[#D92D20]">*</span>}
            </label>
          )}
        </div>
      )}

      {/* Hidden input for form submission */}
      {name && (
        <input
          type="hidden"
          name={name}
          value={isChecked ? value : ""}
        />
      )}
    </div>
  );
}