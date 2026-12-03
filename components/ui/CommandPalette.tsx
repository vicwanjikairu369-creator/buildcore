"use client";

import React, { useState, useCallback, useMemo } from "react";
import { CommandMenu, CommandItem } from "./CommandMenu";

// --- Types ---
type CommandPaletteProps = {
  /** All available commands */
  commands: CommandItem[];
  /** Controlled open state */
  open?: boolean;
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Optional maximum number of recent commands to remember */
  maxRecent?: number;
  /** Show the keyboard hint footer */
  showFooter?: boolean;
  /** Custom class */
  className?: string;
};

export function CommandPalette({
  commands,
  open: controlledOpen,
  onOpenChange,
  placeholder = "Type a command or search...",
  maxRecent = 3,
  showFooter = true,
  className = "",
}: CommandPaletteProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (newOpen: boolean) => {
      if (!isControlled) setInternalOpen(newOpen);
      onOpenChange?.(newOpen);
    },
    [isControlled, onOpenChange]
  );

  // --- Track recently executed commands ---
  const handleCommandExecuted = useCallback(
    (commandId: string) => {
      setRecentIds((prev) => {
        const withoutDuplicates = prev.filter((id) => id !== commandId);
        return [commandId, ...withoutDuplicates].slice(0, maxRecent);
      });
    },
    [maxRecent]
  );

  // --- Wrap commands so we track execution ---
  const wrappedCommands: CommandItem[] = useMemo(() => {
    return commands.map((cmd) => ({
      ...cmd,
      onSelect: () => {
        cmd.onSelect();
        handleCommandExecuted(cmd.id);
        setOpen(false);
      },
    }));
  }, [commands, handleCommandExecuted, setOpen]);

  // --- Compute recent command objects ---
  const recentCommands: CommandItem[] = useMemo(() => {
    return recentIds
      .map((id) => wrappedCommands.find((c) => c.id === id))
      .filter((c): c is CommandItem => c !== undefined);
  }, [recentIds, wrappedCommands]);

  // --- Footer with keyboard hints ---
  const footer = showFooter ? (
    <div className="flex items-center gap-4 text-[10px] text-[#65676B]">
      <span className="flex items-center gap-1">
        <kbd className="px-1 bg-white border border-[#E4E6EB] rounded">↑</kbd>
        <kbd className="px-1 bg-white border border-[#E4E6EB] rounded">↓</kbd>
        <span>Navigate</span>
      </span>
      <span className="flex items-center gap-1">
        <kbd className="px-1 bg-white border border-[#E4E6EB] rounded">↵</kbd>
        <span>Select</span>
      </span>
      <span className="flex items-center gap-1">
        <kbd className="px-1 bg-white border border-[#E4E6EB] rounded">Esc</kbd>
        <span>Close</span>
      </span>
    </div>
  ) : undefined;

  return (
    <CommandMenu
      commands={wrappedCommands}
      recentCommands={recentCommands}
      footer={footer}
      open={isOpen}
      onOpenChange={setOpen}
      placeholder={placeholder}
      className={className}
    />
  );
}