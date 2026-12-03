"use client";

import * as React from "react";

// =============================================================================
// BUILDCORE SOLUTIONS — Tabs
// WAI-ARIA tabs pattern (roving tabindex, automatic activation).
// Controlled or uncontrolled. Data-driven items array.
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// Border #E4E7EC is a design-system neutral hairline (DESIGN_SYSTEM.md §5.1).
//
// Focus ring uses ring-inset because tabs sit inside a horizontal scroll
// container — offset rings would clip at the container edges on mobile.
// See compatibility notes.
// =============================================================================

export type TabsVariant = "underline" | "pills";

export interface TabItem {
  id: string;
  label: string;
  content: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  fullWidth?: boolean;
  className?: string;
  panelClassName?: string;
  tabListLabel?: string;
}

const FOCUS = [
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue",
  "focus-visible:ring-inset",
].join(" ");

const UNDERLINE_BASE = [
  "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-[14px]",
  "transition-colors duration-150 motion-reduce:transition-none",
  FOCUS,
].join(" ");

const PILLS_BASE = [
  "flex items-center gap-2 whitespace-nowrap rounded-[2px] px-3 py-1.5 text-[14px]",
  "transition-colors duration-150 motion-reduce:transition-none",
  FOCUS,
].join(" ");

export function Tabs({
  items,
  value: controlledValue,
  defaultValue,
  onValueChange,
  variant = "underline",
  fullWidth = false,
  className = "",
  panelClassName = "",
  tabListLabel = "Tabs",
}: TabsProps) {
  const isControlled = controlledValue !== undefined;
  const baseId = React.useId();

  const getInitial = () => {
    if (defaultValue !== undefined) return defaultValue;
    return items.find((i) => !i.disabled)?.id ?? "";
  };

  const [internalValue, setInternalValue] = React.useState<string>(getInitial);
  const activeValue = isControlled ? controlledValue : internalValue;

  // Auto-correct: if active is disabled or missing, fall back to first enabled.
  React.useEffect(() => {
    const current = items.find((i) => i.id === activeValue);
    if (current && !current.disabled) return;
    const fallback = items.find((i) => !i.disabled);
    if (!fallback) return;
    if (!isControlled) setInternalValue(fallback.id);
  }, [items, activeValue, isControlled]);

  const setActive = (id: string) => {
    if (!isControlled) setInternalValue(id);
    onValueChange?.(id);
  };

  const tabIdFor = (id: string) => `${baseId}-tab-${id}`;
  const panelIdFor = (id: string) => `${baseId}-panel-${id}`;

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentId: string
  ) => {
    const enabled = items.filter((i) => !i.disabled);
    if (enabled.length === 0) return;
    const currentIdx = enabled.findIndex((i) => i.id === currentId);
    if (currentIdx === -1) return;

    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (currentIdx + 1) % enabled.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (currentIdx - 1 + enabled.length) % enabled.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = enabled.length - 1;
    else return;

    e.preventDefault();
    const target = enabled[nextIdx];
    if (!target) return;
    setActive(target.id);
    // Focus after the state commit so the new active tab receives focus.
    requestAnimationFrame(() => {
      document.getElementById(tabIdFor(target.id))?.focus();
    });
  };

  const tablistClass =
    variant === "underline"
      ? `flex overflow-x-auto border-b border-[#E4E7EC] ${fullWidth ? "w-full" : ""}`
      : `flex gap-1 overflow-x-auto rounded-[4px] bg-grey-light p-1 ${
          fullWidth ? "w-full" : "w-fit"
        }`;

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={tabListLabel}
        aria-orientation="horizontal"
        className={tablistClass.trim()}
      >
        {items.map((item) => {
          const selected = item.id === activeValue;
          const disabled = Boolean(item.disabled);

          const stateClasses =
            variant === "underline"
              ? selected
                ? "border-blue font-medium text-black"
                : "border-transparent text-grey-medium hover:text-black"
              : selected
                ? "bg-white font-medium text-black shadow-[0_1px_2px_rgba(23,23,23,0.06)]"
                : "text-grey-medium hover:text-black";

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={tabIdFor(item.id)}
              aria-selected={selected}
              aria-controls={panelIdFor(item.id)}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              onClick={() => setActive(item.id)}
              onKeyDown={(e) => handleKeyDown(e, item.id)}
              className={[
                variant === "underline" ? UNDERLINE_BASE : PILLS_BASE,
                stateClasses,
                disabled ? "cursor-not-allowed opacity-60" : "",
                fullWidth ? "flex-1 justify-center" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {item.icon && (
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center"
                >
                  {item.icon}
                </span>
              )}
              {item.label}
            </button>
          );
        })}
      </div>

      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={panelIdFor(item.id)}
          aria-labelledby={tabIdFor(item.id)}
          tabIndex={0}
          hidden={item.id !== activeValue}
          className={[
            "mt-4 rounded-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-white",
            panelClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}