"use client";

import * as React from "react";
import { createPortal } from "react-dom";

// =============================================================================
// BUILDCORE SOLUTIONS — Dropdown
// Accessible actions menu. Portal to body, fixed positioning from trigger rect.
// Menu semantics (role="menu" / role="menuitem") — for commands, not navigation.
// Controlled or uncontrolled. Keyboard: ArrowUp/Down, Home/End, Escape, Tab.
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// Border #E4E7EC is a design-system neutral hairline (DESIGN_SYSTEM.md §5.1).
// z-[75] — above Modal (70), below toasts (80).
// =============================================================================

type Item = {
  type?: "item";
  id: string;
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  destructive?: boolean;
};

type Separator = { type: "separator"; id: string };
type Group = { type: "group"; id: string; label: string; items: Item[] };
type Entry = Item | Separator | Group;

export interface DropdownProps {
  trigger: React.ReactElement;
  items: Entry[];
  align?: "start" | "end";
  width?: number | "auto" | "trigger";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  menuLabel?: string;
}

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not([disabled])';

export function Dropdown({
  trigger,
  items,
  align = "start",
  width = "trigger",
  open: controlledOpen,
  onOpenChange,
  className = "",
  menuLabel = "Actions",
}: DropdownProps) {
  const [mounted, setMounted] = React.useState(false);
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const triggerRef = React.useRef<HTMLSpanElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const menuId = React.useId();
  const previouslyFocusedRef = React.useRef<HTMLElement | null>(null);

  const [positioned, setPositioned] = React.useState(false);
  const [position, setPosition] = React.useState<{
    top: number;
    left: number;
    width: number | undefined;
  }>({ top: 0, left: 0, width: undefined });

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  // Portal hydration safety.
  React.useEffect(() => setMounted(true), []);

  // Reset positioned flag when closed, so reopening remeasures.
  React.useEffect(() => {
    if (!open) setPositioned(false);
  }, [open]);

  // Capture and restore focus across the open/close cycle.
  React.useEffect(() => {
    if (open) {
      previouslyFocusedRef.current = document.activeElement as HTMLElement;
      return;
    }
    const toRestore = previouslyFocusedRef.current;
    previouslyFocusedRef.current = null;
    if (!toRestore) return;
    const active = document.activeElement;
    if (!active || active === document.body) toRestore.focus();
  }, [open]);

  // Measure trigger, position menu, follow scroll/resize.
  React.useLayoutEffect(() => {
    if (!open || !mounted) return;
    const triggerEl = triggerRef.current;
    const menuEl = menuRef.current;
    if (!triggerEl || !menuEl) return;

    const update = () => {
      const triggerRect = triggerEl.getBoundingClientRect();
      const menuRect = menuEl.getBoundingClientRect();
      const pad = 8;

      let top = triggerRect.bottom + 4;
      if (
        top + menuRect.height > window.innerHeight - pad &&
        triggerRect.top - menuRect.height - 4 > pad
      ) {
        top = triggerRect.top - menuRect.height - 4;
      }
      top = Math.max(pad, top);

      let left =
        align === "start"
          ? triggerRect.left
          : triggerRect.right - menuRect.width;
      left = Math.max(
        pad,
        Math.min(left, window.innerWidth - menuRect.width - pad)
      );

      let finalWidth: number | undefined;
      if (width === "trigger") finalWidth = triggerRect.width;
      else if (typeof width === "number") finalWidth = width;

      setPosition({ top, left, width: finalWidth });
      setPositioned(true);
    };

    update();
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [open, mounted, align, width]);

  // Focus first item after positioning.
  React.useEffect(() => {
    if (!open || !positioned) return;
    menuRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus();
  }, [open, positioned]);

  // Close on outside mousedown.
  React.useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (
        menuRef.current?.contains(e.target as Node) ||
        triggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open, setOpen]);

  // Close on Escape (from anywhere while open).
  React.useEffect(() => {
    if (!open) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [open, setOpen]);

  const handleTriggerClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(!open);
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent) => {
    const menu = menuRef.current;
    if (!menu) return;
    const focusables = Array.from(
      menu.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)
    );
    if (focusables.length === 0) return;
    const current = focusables.indexOf(document.activeElement as HTMLElement);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusables[(current + 1) % focusables.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusables[(current - 1 + focusables.length) % focusables.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      focusables[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      focusables[focusables.length - 1]?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const handleItemClick = (item: Item) => {
    if (item.disabled) return;
    item.onClick();
    setOpen(false);
  };

  const enhancedTrigger = React.isValidElement(trigger)
    ? React.cloneElement(trigger as React.ReactElement<Record<string, unknown>>, {
        "aria-haspopup": "menu" as const,
        "aria-expanded": open,
        ...(open ? { "aria-controls": menuId } : {}),
      })
    : trigger;

  const menu = open ? (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-label={menuLabel}
      onKeyDown={handleMenuKeyDown}
      style={{
        top: position.top,
        left: position.left,
        width: position.width,
        visibility: positioned ? "visible" : "hidden",
      }}
      className={[
        "fixed z-[75] max-h-[320px] overflow-y-auto rounded-[4px] border border-[#E4E7EC] bg-white py-1 shadow-[0_4px_12px_rgba(23,23,23,0.08)]",
        position.width ? "" : "min-w-[200px]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {items.map((entry) => renderEntry(entry, handleItemClick, menuId))}
    </div>
  ) : null;

  return (
    <>
      <span ref={triggerRef} onClick={handleTriggerClick} className="inline-block">
        {enhancedTrigger}
      </span>
      {mounted && open && createPortal(menu, document.body)}
    </>
  );
}

// -----------------------------------------------------------------------------
// Renderers
// -----------------------------------------------------------------------------

function renderEntry(
  entry: Entry,
  onClick: (item: Item) => void,
  menuId: string
): React.ReactNode {
  if ("type" in entry && entry.type === "separator") {
    return (
      <div key={entry.id} role="separator" className="my-1 h-px bg-[#E4E7EC]" />
    );
  }
  if ("type" in entry && entry.type === "group") {
    const labelId = `${menuId}-${entry.id}`;
    return (
      <div key={entry.id} role="group" aria-labelledby={labelId}>
        <div
          id={labelId}
          className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium"
        >
          {entry.label}
        </div>
        {entry.items.map((item) => renderItem(item, onClick))}
      </div>
    );
  }
  return renderItem(entry as Item, onClick);
}

function renderItem(item: Item, onClick: (item: Item) => void) {
  return (
    <button
      key={item.id}
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={item.disabled}
      onClick={() => onClick(item)}
      className={[
        "flex w-full items-start gap-3 px-3 py-2 text-left text-[14px] transition-colors duration-150",
        "focus-visible:outline-none focus-visible:bg-grey-light",
        item.disabled
          ? "cursor-not-allowed text-grey-medium/60"
          : "text-black hover:bg-grey-light",
        item.destructive && !item.disabled ? "font-medium" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {item.icon && (
        <span
          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          {item.icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="block truncate">{item.label}</span>
        {item.description && (
          <span className="block truncate text-[12px] font-normal text-grey-medium">
            {item.description}
          </span>
        )}
      </span>
    </button>
  );
}