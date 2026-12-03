"use client";

import React from "react";

// --- Types ---
type Density = "compact" | "comfortable" | "spacious";

export type Column<T> = {
  /** Unique key for the column */
  key: string;
  /** Header label */
  header: string;
  /** Field key to access */
  accessor?: keyof T;
  /** Custom render function (takes priority over accessor) */
  render?: (row: T) => React.ReactNode;
  /** Optional alignment */
  align?: "left" | "center" | "right";
  /** Column width (e.g., "w-32", "w-full") */
  width?: string;
  /** Hide this column on mobile (below md) */
  hideOnMobile?: boolean;
  headerRender?: () => React.ReactNode;
};

type TableProps<T> = {
  /** Column definitions */
  columns: Column<T>[];
  /** Row data */
  data: T[];
  /** Row key accessor (string or function) */
  rowKey: keyof T | ((row: T) => string);
  /** Density of rows */
  density?: Density;
  /** Zebra stripe rows */
  striped?: boolean;
  /** Show cell borders */
  bordered?: boolean;
  /** Callback when a row is clicked */
  onRowClick?: (row: T) => void;
  /** If true, shows a loading skeleton (use children) */
  loading?: boolean;
  /** Content to render in place of tbody when loading or empty */
  children?: React.ReactNode;
  /** Custom class for the outer wrapper */
  className?: string;
};

// --- Density Config ---
const DENSITY_MAP: Record<Density, { cell: string; header: string }> = {
  compact: { cell: "px-3 py-2 text-xs", header: "px-3 py-2 text-xs" },
  comfortable: { cell: "px-4 py-3 text-sm", header: "px-4 py-3 text-sm" },
  spacious: { cell: "px-5 py-4 text-sm", header: "px-5 py-4 text-sm" },
};

// --- Alignment Config ---
const ALIGN_MAP = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export function Table<T>({
  columns,
  data,
  rowKey,
  density = "comfortable",
  striped = false,
  bordered = false,
  onRowClick,
  loading = false,
  children,
  className = "",
}: TableProps<T>) {
  const isEmpty = !loading && data.length === 0;
  const showChildren = loading || isEmpty;

  const getRowKey = (row: T, index: number): string => {
    if (typeof rowKey === "function") return rowKey(row);
    return String(row[rowKey]) || String(index);
  };

  const getCellValue = (row: T, col: Column<T>): React.ReactNode => {
    if (col.render) return col.render(row);
    if (col.accessor) return String(row[col.accessor] ?? "");
    return "";
  };

  const densityConfig = DENSITY_MAP[density];

  return (
    <div className={`w-full overflow-x-auto border border-[#E4E6EB] rounded-lg ${className}`}>
      <table className="w-full min-w-full border-collapse text-left">
        {/* HEADER */}
        <thead className="bg-[#F2F4F7]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`font-semibold text-[#65676B] uppercase tracking-wider whitespace-nowrap
                  ${densityConfig.header}
                  ${col.align ? ALIGN_MAP[col.align] : "text-left"}
                  ${col.width || ""}
                  ${col.hideOnMobile ? "hidden md:table-cell" : ""}
                  ${bordered ? "border border-[#E4E6EB]" : "border-b border-[#E4E6EB]"}
                `}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>

        {/* BODY */}
        <tbody>
          {showChildren ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-6 py-4 text-center"
              >
                {children}
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => (
              <tr
                key={getRowKey(row, rowIndex)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
                role={onRowClick ? "button" : undefined}
                className={`transition-colors
                  ${striped && rowIndex % 2 === 1 ? "bg-[#F2F4F7]/40" : "bg-white"}
                  ${onRowClick ? "cursor-pointer hover:bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0866FF]" : ""}
                `}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`text-[#171717] align-middle
                      ${densityConfig.cell}
                      ${col.align ? ALIGN_MAP[col.align] : "text-left"}
                      ${col.hideOnMobile ? "hidden md:table-cell" : ""}
                      ${bordered ? "border border-[#E4E6EB]" : "border-b border-[#E4E6EB]"}
                    `}
                  >
                    {getCellValue(row, col)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}