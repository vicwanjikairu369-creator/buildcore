"use client";

import React, { useState, useCallback, useId, memo } from "react";

// --- Types ---
export type TreeNode = {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
  /** When false, node cannot be selected */
  selectable?: boolean;
  children?: TreeNode[];
};

type TreeViewProps = {
  nodes: TreeNode[];
  /** Controlled expanded node IDs */
  expandedIds?: string[];
  /** Default expanded node IDs (uncontrolled) */
  defaultExpandedIds?: string[];
  /** Callback when expansion changes */
  onExpandedChange?: (ids: string[]) => void;
  /** Enable node selection */
  selectable?: boolean;
  /** Controlled selected node ID */
  selectedId?: string;
  /** Default selected node ID */
  defaultSelectedId?: string;
  /** Callback when a node is selected */
  onSelect?: (node: TreeNode) => void;
  /** Enable checkboxes */
  showCheckboxes?: boolean;
  /** Controlled checked node IDs */
  checkedIds?: string[];
  /** Default checked node IDs */
  defaultCheckedIds?: string[];
  /** Callback when checkboxes change */
  onCheckChange?: (checkedIds: string[]) => void;
  /** Optional empty-state content */
  emptyContent?: React.ReactNode;
  /** Custom class for the wrapper */
  className?: string;
};

// --- Internal node props ---
type NodeRenderProps = {
  node: TreeNode;
  level: number;
  expandedSet: Set<string>;
  onToggle: (id: string) => void;
  selectable: boolean;
  selectedId?: string;
  onSelect?: (node: TreeNode) => void;
  showCheckboxes: boolean;
  checkedSet: Set<string>;
  onCheck: (id: string, checked: boolean) => void;
};

const TreeItem = memo(function TreeItem({
  node,
  level,
  expandedSet,
  onToggle,
  selectable,
  selectedId,
  onSelect,
  showCheckboxes,
  checkedSet,
  onCheck,
}: NodeRenderProps) {
  const hasChildren = !!node.children && node.children.length > 0;
  const isExpanded = expandedSet.has(node.id);
  const isSelected = selectedId === node.id;
  const isChecked = checkedSet.has(node.id);
  const isDisabled = !!node.disabled;
  const isSelectable = selectable && node.selectable !== false && !isDisabled;

  const handleSelect = () => {
    if (!isSelectable) return;
    onSelect?.(node);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleSelect();
    }
    // ArrowRight expands
    if (e.key === "ArrowRight" && hasChildren && !isExpanded) {
      e.preventDefault();
      onToggle(node.id);
    }
    // ArrowLeft collapses
    if (e.key === "ArrowLeft" && hasChildren && isExpanded) {
      e.preventDefault();
      onToggle(node.id);
    }
  };

  return (
    <li role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined} aria-selected={isSelected}>
      <div
        className={`group flex items-center gap-1.5 py-1.5 pr-2 rounded-md transition-colors
          ${isSelected ? "bg-[#0866FF]/10" : "hover:bg-[#F2F4F7]"}
          ${isDisabled ? "opacity-50" : ""}
        `}
        style={{ paddingLeft: `${level * 20 + 4}px` }}
      >
        {/* Expand/Collapse button */}
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(node.id)}
            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${node.label}`}
            aria-expanded={isExpanded}
            className="shrink-0 w-5 h-5 flex items-center justify-center text-[#65676B] hover:text-[#171717] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
          >
            <svg
              className={`w-3 h-3 transition-transform duration-150 motion-reduce:transition-none ${isExpanded ? "rotate-90" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        ) : (
          <span className="shrink-0 w-5 h-5" aria-hidden="true" />
        )}

        {/* Checkbox */}
        {showCheckboxes && (
          <input
            type="checkbox"
            checked={isChecked}
            disabled={isDisabled}
            onChange={(e) => onCheck(node.id, e.target.checked)}
            aria-label={`Select ${node.label}`}
            className="shrink-0 w-4 h-4 rounded border-[#E4E6EB] text-[#0866FF] focus:ring-2 focus:ring-[#0866FF] focus:ring-offset-0 cursor-pointer disabled:cursor-not-allowed"
          />
        )}

        {/* Main selectable label */}
        <button
          type="button"
          onClick={handleSelect}
          onKeyDown={handleKeyDown}
          disabled={!isSelectable}
          aria-pressed={isSelected}
          className={`flex-1 flex items-center gap-2 min-w-0 text-left rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] py-0.5
            ${isSelectable ? "cursor-pointer" : "cursor-default"}
          `}
        >
          {node.icon && (
            <span className="shrink-0 w-4 h-4 flex items-center justify-center text-[#65676B]" aria-hidden="true">
              {node.icon}
            </span>
          )}
          <span className="flex-1 min-w-0">
            <span className={`block text-sm truncate ${isSelected ? "font-semibold text-[#0866FF]" : "text-[#171717]"}`}>
              {node.label}
            </span>
            {node.description && (
              <span className="block text-xs text-[#65676B] truncate">{node.description}</span>
            )}
          </span>
          {node.badge && <span className="shrink-0">{node.badge}</span>}
        </button>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <ul role="group">
          {node.children!.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              level={level + 1}
              expandedSet={expandedSet}
              onToggle={onToggle}
              selectable={selectable}
              selectedId={selectedId}
              onSelect={onSelect}
              showCheckboxes={showCheckboxes}
              checkedSet={checkedSet}
              onCheck={onCheck}
            />
          ))}
        </ul>
      )}
    </li>
  );
});

// --- Main Component ---
export function TreeView({
  nodes,
  expandedIds: controlledExpandedIds,
  defaultExpandedIds = [],
  onExpandedChange,
  selectable = false,
  selectedId: controlledSelectedId,
  defaultSelectedId,
  onSelect,
  showCheckboxes = false,
  checkedIds: controlledCheckedIds,
  defaultCheckedIds = [],
  onCheckChange,
  emptyContent,
  className = "",
}: TreeViewProps) {
  const uniqueId = useId();

  // --- Expansion State ---
  const isExpansionControlled = controlledExpandedIds !== undefined;
  const [internalExpanded, setInternalExpanded] = useState<string[]>(defaultExpandedIds);
  const activeExpandedIds = isExpansionControlled ? controlledExpandedIds : internalExpanded;
  const expandedSet = new Set(activeExpandedIds);

  const handleToggle = useCallback(
    (id: string) => {
      const next = activeExpandedIds.includes(id)
        ? activeExpandedIds.filter((x) => x !== id)
        : [...activeExpandedIds, id];
      if (!isExpansionControlled) setInternalExpanded(next);
      onExpandedChange?.(next);
    },
    [activeExpandedIds, isExpansionControlled, onExpandedChange]
  );

  // --- Selection State ---
  const isSelectionControlled = controlledSelectedId !== undefined;
  const [internalSelected, setInternalSelected] = useState<string | undefined>(defaultSelectedId);
  const activeSelectedId = isSelectionControlled ? controlledSelectedId : internalSelected;

  const handleSelect = useCallback(
    (node: TreeNode) => {
      if (!isSelectionControlled) setInternalSelected(node.id);
      onSelect?.(node);
    },
    [isSelectionControlled, onSelect]
  );

  // --- Checkbox State ---
  const isCheckedControlled = controlledCheckedIds !== undefined;
  const [internalChecked, setInternalChecked] = useState<string[]>(defaultCheckedIds);
  const activeCheckedIds = isCheckedControlled ? controlledCheckedIds : internalChecked;
  const checkedSet = new Set(activeCheckedIds);

  const handleCheck = useCallback(
    (id: string, checked: boolean) => {
      const next = checked
        ? [...activeCheckedIds, id]
        : activeCheckedIds.filter((x) => x !== id);
      if (!isCheckedControlled) setInternalChecked(next);
      onCheckChange?.(next);
    },
    [activeCheckedIds, isCheckedControlled, onCheckChange]
  );

  // --- Empty state ---
  if (nodes.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        {emptyContent || (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <svg className="w-8 h-8 text-[#65676B] mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <p className="text-sm text-[#65676B]">No items to display.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <ul
      role="tree"
      aria-label="Tree view"
      aria-multiselectable={showCheckboxes || undefined}
      className={`w-full ${className}`}
    >
      {nodes.map((node) => (
        <TreeItem
          key={node.id}
          node={node}
          level={0}
          expandedSet={expandedSet}
          onToggle={handleToggle}
          selectable={selectable}
          selectedId={activeSelectedId}
          onSelect={handleSelect}
          showCheckboxes={showCheckboxes}
          checkedSet={checkedSet}
          onCheck={handleCheck}
        />
      ))}
    </ul>
  );
}