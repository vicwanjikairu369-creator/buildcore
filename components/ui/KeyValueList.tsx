import React from "react";
import { CopyButton } from "./CopyButton";

// --- Types ---
export type KeyValueItem = {
  /** Unique key for React reconciliation */
  key?: string;
  /** Label (e.g., "Project name") */
  label: string;
  /** Value — accepts text or any React node */
  value: React.ReactNode;
  /** Optional description rendered below the value */
  description?: string;
  /** Optional icon rendered before the label */
  icon?: React.ReactNode;
  /** Optional badge rendered beside the label */
  badge?: React.ReactNode;
  /** Show a copy button next to the value (requires value to be a string) */
  copyable?: boolean;
  /** Hide this item entirely */
  hidden?: boolean;
};

type KeyValueListProps = {
  items: KeyValueItem[];
  /** Horizontal = label left / value right. Vertical = label above value. */
  layout?: "horizontal" | "vertical";
  /** Number of columns (1, 2, or 3) */
  columns?: 1 | 2 | 3;
  /** Density */
  density?: "compact" | "comfortable";
  /** Show dividers between items */
  dividers?: boolean;
  /** Text to show when value is empty */
  emptyFallback?: string;
  /** Content shown when items list is empty */
  emptyContent?: React.ReactNode;
  /** Custom class for the wrapper */
  className?: string;
};

// --- Density Config ---
const DENSITY_MAP = {
  compact: { row: "py-2", label: "text-xs", value: "text-sm" },
  comfortable: { row: "py-3", label: "text-sm", value: "text-sm" },
};

// --- Empty value resolver ---
const isEmpty = (v: React.ReactNode): boolean => {
  if (v === null || v === undefined) return true;
  if (typeof v === "string" && v.trim() === "") return true;
  return false;
};

// --- Column config ---
const COLUMN_MAP: Record<1 | 2 | 3, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
};

export function KeyValueList({
  items,
  layout = "horizontal",
  columns = 1,
  density = "comfortable",
  dividers = true,
  emptyFallback = "—",
  emptyContent,
  className = "",
}: KeyValueListProps) {
  const visibleItems = items.filter((item) => !item.hidden);
  const densityConfig = DENSITY_MAP[density];

  // --- Empty state ---
  if (visibleItems.length === 0) {
    return (
      <div className={`w-full ${className}`}>
        {emptyContent || (
          <div className="py-8 text-center text-sm text-[#65676B]">
            No information available.
          </div>
        )}
      </div>
    );
  }

  return (
    <dl
      className={`grid ${COLUMN_MAP[columns]} gap-x-6 ${dividers ? "divide-y divide-[#E4E6EB]" : ""} ${className}`}
    >
      {visibleItems.map((item, index) => {
        const key = item.key ?? item.label;
        const valueIsEmpty = isEmpty(item.value);
        const valueContent = valueIsEmpty ? (
          <span className="text-[#65676B] italic">{emptyFallback}</span>
        ) : (
          item.value
        );

        // Horizontal: label + value side by side
        // Vertical: label above value
        const isHorizontal = layout === "horizontal";

        return (
          <div
            key={key}
            className={`${densityConfig.row} ${dividers ? "border-t border-[#E4E6EB] first:border-t-0 sm:[&:nth-child(-n+${columns})]:border-t-0" : ""} ${
              isHorizontal
                ? "flex items-start justify-between gap-4"
                : "flex flex-col gap-1"
            }`}
          >
            {/* Label (dt) */}
            <dt className={`flex items-center gap-1.5 shrink-0 ${isHorizontal ? "min-w-[140px]" : ""}`}>
              {item.icon && (
                <span className="shrink-0 w-4 h-4 text-[#65676B] flex items-center justify-center" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span className={`font-medium text-[#65676B] ${densityConfig.label}`}>
                {item.label}
              </span>
              {item.badge && <span className="shrink-0">{item.badge}</span>}
            </dt>

            {/* Value (dd) */}
            <dd className={`flex-1 min-w-0 flex items-start gap-2 ${isHorizontal ? "justify-end text-right" : ""}`}>
              <div className={`break-words min-w-0 ${densityConfig.value} text-[#171717]`}>
                {valueContent}
                {item.description && (
                  <p className="text-xs text-[#65676B] mt-0.5">{item.description}</p>
                )}
              </div>
              {item.copyable && typeof item.value === "string" && item.value && (
                <CopyButton value={item.value} size="sm" />
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}