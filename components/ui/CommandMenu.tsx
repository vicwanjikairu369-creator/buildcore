"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useId,
  useCallback,
} from "react";

// --- Types ---
export type CommandItem = {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  shortcut?: string[];
  disabled?: boolean;
  onSelect: () => void;
  group?: string;
};

type CommandMenuProps = {
  /** Array of commands to display */
  commands: CommandItem[];
  /** --- NEW --- Recently used commands pinned under a "Recent" group */
  recentCommands?: CommandItem[];
  /** --- NEW --- Custom footer content (e.g., keyboard hint bar) */
  footer?: React.ReactNode;
  /** Controlled open state */
  open?: boolean;
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void;
  /** Placeholder for the search input */
  placeholder?: string;
  /** Custom CSS classes for the dialog */
  className?: string;
};

export function CommandMenu({
  commands,
  recentCommands = [], // --- NEW ---
  footer, // --- NEW ---
  open: controlledOpen,
  onOpenChange,
  placeholder = "Type a command or search...",
  className = "",
}: CommandMenuProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const uniqueId = useId();

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (newOpen: boolean) => {
      if (!isControlled) setInternalOpen(newOpen);
      onOpenChange?.(newOpen);
      if (!newOpen) {
        setSearch("");
        setSelectedIndex(0);
      }
    },
    [isControlled, onOpenChange]
  );

  // --- Global Keyboard Shortcut (Cmd+K / Ctrl+K) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!isTyping) {
          e.preventDefault();
          setOpen(!isOpen);
        }
      }

      if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, setOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  // --- NEW: Merge recent + regular commands (recent pinned at top) ---
  const allCommands = useMemo(() => {
    if (recentCommands.length === 0) return commands;

    const recentIds = new Set(recentCommands.map((c) => c.id));
    const nonRecent = commands.filter((c) => !recentIds.has(c.id));

    // Tag recents with group "Recent" so they render in their own section
    const taggedRecent = recentCommands.map((c) => ({
      ...c,
      group: "Recent",
    }));

    return [...taggedRecent, ...nonRecent];
  }, [commands, recentCommands]);

  // --- Filtering & Grouping (uses allCommands) ---
  const filteredCommands = useMemo(() => {
    const query = search.toLowerCase();
    return allCommands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(query) ||
        cmd.description?.toLowerCase().includes(query)
    );
  }, [allCommands, search]);

  // Reset selected index when search changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  // --- Keyboard Navigation (Arrow Up/Down, Enter) ---
  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => {
        const next = prev + 1;
        if (next >= filteredCommands.length) return 0;
        while (filteredCommands[next]?.disabled) {
          if (next >= filteredCommands.length - 1) return prev;
        }
        return next;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => {
        const next = prev - 1;
        if (next < 0) return filteredCommands.length - 1;
        while (filteredCommands[next]?.disabled) {
          if (next <= 0) return prev;
        }
        return next;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selected = filteredCommands[selectedIndex];
      if (selected && !selected.disabled) {
        selected.onSelect();
        setOpen(false);
      }
    }
  };

  // Scroll selected item into view
  useEffect(() => {
    const selectedEl = document.getElementById(
      `${uniqueId}-item-${selectedIndex}`
    );
    if (selectedEl && listRef.current) {
      selectedEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex, uniqueId]);

  if (!isOpen) return null;

  // Group commands
  const grouped = filteredCommands.reduce((acc, cmd) => {
    const groupName = cmd.group || "General";
    if (!acc[groupName]) acc[groupName] = [];
    acc[groupName].push(cmd);
    return acc;
  }, {} as Record<string, CommandItem[]>);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[15vh]">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#171717]/40 backdrop-blur-sm transition-opacity motion-reduce:transition-none"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      {/* Dialog Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Menu"
        className={`relative w-full max-w-lg bg-white rounded-xl shadow-2xl border border-[#E4E6EB] overflow-hidden flex flex-col mx-4 transition-all duration-200 motion-reduce:transition-none ${className}`}
      >
        {/* Search Input */}
        <div className="flex items-center px-4 py-3 border-b border-[#E4E6EB]">
          <svg
            className="w-5 h-5 text-[#65676B] mr-3 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleListKeyDown}
            placeholder={placeholder}
            role="combobox"
            aria-expanded={true}
            aria-controls={`${uniqueId}-listbox`}
            aria-activedescendant={
              filteredCommands[selectedIndex]
                ? `${uniqueId}-item-${selectedIndex}`
                : undefined
            }
            className="flex-1 bg-transparent border-none outline-none text-[#171717] placeholder-[#65676B] text-sm"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-[#65676B] bg-[#F2F4F7] rounded border border-[#E4E6EB]">
            ESC
          </kbd>
        </div>

        {/* Command List */}
        <div
          ref={listRef}
          id={`${uniqueId}-listbox`}
          role="listbox"
          className="overflow-y-auto max-h-[60vh] p-2 space-y-4"
        >
          {filteredCommands.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#65676B]">
              No results found for &quot;{search}&quot;.
            </div>
          ) : (
            Object.entries(grouped).map(([groupName, items]) => (
              <div key={groupName}>
                <div className="px-2 mb-1 text-xs font-semibold text-[#65676B] uppercase tracking-wider">
                  {groupName}
                </div>
                {items.map((cmd) => {
                  const globalIndex = filteredCommands.indexOf(cmd);
                  const isSelected = globalIndex === selectedIndex;
                  
                  return (
                    <div
                      key={cmd.id}
                      id={`${uniqueId}-item-${globalIndex}`}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={cmd.disabled}
                      onClick={() => {
                        if (!cmd.disabled) {
                          cmd.onSelect();
                          setOpen(false);
                        }
                      }}
                      onMouseEnter={() => !cmd.disabled && setSelectedIndex(globalIndex)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
                        cmd.disabled
                          ? "opacity-50 cursor-not-allowed text-[#65676B]"
                          : isSelected
                          ? "bg-[#F2F4F7] text-[#171717]"
                          : "text-[#171717] hover:bg-[#F2F4F7]"
                      }`}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        {cmd.icon && <span className="shrink-0">{cmd.icon}</span>}
                        <div className="flex flex-col truncate">
                          <span className="font-medium truncate">{cmd.label}</span>
                          {cmd.description && (
                            <span className="text-xs text-[#65676B] truncate">
                              {cmd.description}
                            </span>
                          )}
                        </div>
                      </div>
                      {cmd.shortcut && (
                        <div className="flex gap-1 shrink-0 ml-4">
                          {cmd.shortcut.map((key) => (
                            <kbd
                              key={key}
                              className="px-1.5 py-0.5 text-[10px] font-medium text-[#65676B] bg-[#F2F4F7] rounded border border-[#E4E6EB]"
                            >
                              {key}
                            </kbd>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* --- NEW: Footer (keyboard hints, etc.) --- */}
        {footer && (
          <div className="border-t border-[#E4E6EB] px-4 py-2 bg-[#F2F4F7]/50 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}