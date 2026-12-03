"use client";

import React, { createContext, useContext, useId, useState } from "react";

// --- Types ---
type AccordionContextType = {
  openItems: string[];
  toggleItem: (value: string) => void;
  allowMultiple: boolean;
  variant: "default" | "bordered";
  size: "default" | "compact";
  disabled?: boolean;
};

type AccordionProps = {
  children: React.ReactNode;
  /** Allow multiple items to be open at the same time */
  allowMultiple?: boolean;
  /** Controlled: Array of open item values */
  value?: string[];
  /** Uncontrolled: Initial open items */
  defaultValue?: string[];
  /** Callback when open items change */
  onValueChange?: (value: string[]) => void;
  /** Visual style */
  variant?: "default" | "bordered";
  /** Size/spacing style */
  size?: "default" | "compact";
  /** Disable the entire accordion */
  disabled?: boolean;
  className?: string;
};

type AccordionItemProps = {
  value: string;
  title: React.ReactNode;
  children: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
};

// --- Context ---
const AccordionContext = createContext<AccordionContextType | null>(null);

// --- Main Accordion Component ---
export function Accordion({
  children,
  allowMultiple = false,
  value,
  defaultValue = [],
  onValueChange,
  variant = "default",
  size = "default",
  disabled = false,
  className = "",
}: AccordionProps) {
  const [internalOpenItems, setInternalOpenItems] = useState<string[]>(defaultValue);

  // Determine if controlled
  const isControlled = value !== undefined;
  const openItems = isControlled ? value : internalOpenItems;

  const toggleItem = (itemValue: string) => {
    let newOpenItems: string[];

    if (openItems.includes(itemValue)) {
      newOpenItems = openItems.filter((item) => item !== itemValue);
    } else {
      if (allowMultiple) {
        newOpenItems = [...openItems, itemValue];
      } else {
        newOpenItems = [itemValue];
      }
    }

    if (!isControlled) {
      setInternalOpenItems(newOpenItems);
    }
    onValueChange?.(newOpenItems);
  };

  return (
    <AccordionContext.Provider
      value={{ openItems, toggleItem, allowMultiple, variant, size, disabled }}
    >
      <div className={`w-full flex flex-col ${className}`}>
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

// --- Accordion Item Component ---
export function AccordionItem({
  value,
  title,
  children,
  icon,
  disabled: itemDisabled,
  className = "",
}: AccordionItemProps) {
  const context = useContext(AccordionContext);
  const [isMounted, setIsMounted] = useState(false);
  
  // Stable unique IDs for accessibility
  const uniqueId = useId();
  const buttonId = `accordion-trigger-${uniqueId}`;
  const panelId = `accordion-panel-${uniqueId}`;

  if (!context) {
    throw new Error("AccordionItem must be used within an Accordion");
  }

  const { openItems, toggleItem, variant, size, disabled: contextDisabled } = context;

  const isOpen = openItems.includes(value);
  const isDisabled = itemDisabled || contextDisabled;

  // Handle Enter and Space for keyboard accessibility
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isDisabled) toggleItem(value);
    }
  };

  const baseStyles = "w-full text-left focus:outline-none";
  const transitionStyles = "transition-all duration-300 ease-in-out motion-reduce:transition-none";
  
  const variantStyles = {
    default: "border-b border-[#E4E6EB] last:border-b-0",
    bordered: "border border-[#E4E6EB] rounded-lg mb-2 overflow-hidden shadow-sm",
  }[variant];

  const sizeStyles = {
    default: "px-4 py-4 md:px-6 md:py-5",
    compact: "px-3 py-3",
  }[size];

  const triggerHover = isDisabled
    ? "cursor-not-allowed opacity-60"
    : "hover:bg-[#F2F4F7] cursor-pointer";

  const iconColor = isOpen ? "text-[#0866FF]" : "text-[#65676B]";

  return (
    <div className={`${variantStyles} ${className}`}>
      <h3 className="m-0">
        <button
          type="button"
          id={buttonId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-disabled={isDisabled}
          disabled={isDisabled}
          onClick={() => !isDisabled && toggleItem(value)}
          onKeyDown={handleKeyDown}
          className={`group flex items-center justify-between ${baseStyles} ${sizeStyles} ${triggerHover} ${transitionStyles} focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-inset`}
        >
          <div className="flex items-center gap-3">
            {icon && <span className={`${iconColor} ${transitionStyles}`}>{icon}</span>}
            <span className="font-semibold text-[#171717]">{title}</span>
          </div>
          
          {/* Chevron Indicator */}
          <span className={`flex-shrink-0 ml-4 ${iconColor} ${transitionStyles} ${isOpen ? "rotate-180" : "rotate-0"}`}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M4 6L8 10L12 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
      </h3>

      {/* Content Panel */}
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className={`grid ${transitionStyles} ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className={`${sizeStyles} pt-0 text-[#65676B] text-sm md:text-base leading-relaxed`}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}