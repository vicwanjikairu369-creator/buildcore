"use client";

import React, { useMemo, useState, useCallback, useEffect, useId } from "react";
import { Table, Column } from "./Table";
import { Pagination } from "./Pagination";

// --- Types ---
export type DataColumnFilter =
  | { type: "text" }
  | { type: "select"; options: { value: string; label: string }[] };

export type DataColumn<T> = Column<T> & {
  /** Enable sorting on this column */
  sortable?: boolean;
  /** Custom sort value extractor (defaults to accessor value) */
  sortValue?: (row: T) => string | number | Date;
  /** Enable a filter on this column */
  filter?: DataColumnFilter;
};

type DataTableProps<T> = {
  columns: DataColumn<T>[];
  data: T[];
  rowKey: keyof T | ((row: T) => string);
  /** Enable global search */
  searchable?: boolean;
  /** Enable row selection */
  selectable?: boolean;
  /** Enable page selection header checkbox */
  selectAllAcrossPages?: boolean;
  /** Page size (0 to disable pagination) */
  pageSize?: number;
  /** Loading state */
  loading?: boolean;
  /** Empty-state content (no data) */
  emptyContent?: React.ReactNode;
  /** No-results content (filters/search produced nothing) */
  noResultsContent?: React.ReactNode;
  /** Callback when selected rows change */
  onSelectionChange?: (selectedRows: T[]) => void;
  /** Initial sort */
  defaultSort?: { key: string; direction: "asc" | "desc" };
  /** Custom class for the wrapper */
  className?: string;
};

// --- Helpers ---
const getRowKeyString = <T,>(row: T, rowKey: keyof T | ((row: T) => string)): string => {
  if (typeof rowKey === "function") return rowKey(row);
  return String(getObjectProperty(row, rowKey));
};

const getObjectProperty = <T,>(row: T, key: keyof T | string): unknown => {
  if (typeof row !== "object" || row === null) return undefined;
  return (row as unknown as Record<string, unknown>)[String(key)];
};

const getSortValue = <T,>(row: T, col: DataColumn<T>): string | number | Date => {
  if (col.sortValue) return col.sortValue(row);
  if (col.accessor) {
    const val = getObjectProperty(row, col.accessor);
    if (typeof val === "string" || typeof val === "number") return val;
    if (val instanceof Date) return val;
    return "";
  }
  return "";
};

const compareValues = (a: string | number | Date, b: string | number | Date): number => {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).toLowerCase().localeCompare(String(b).toLowerCase());
};

// --- Main Component ---
export function DataTable<T>({
  columns,
  data,
  rowKey,
  searchable = false,
  selectable = false,
  pageSize = 10,
  loading = false,
  emptyContent,
  noResultsContent,
  onSelectionChange,
  defaultSort,
  className = "",
}: DataTableProps<T>) {
  // --- State ---
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" } | null>(
    defaultSort || null
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const uniqueId = useId();

  // --- Reset page when filters/search change ---
  useEffect(() => {
    setCurrentPage(1);
  }, [search, filters]);

  // --- Pipeline: search → filter → sort → paginate ---
  const filteredData = useMemo(() => {
    let result = data;

    // Global search
    if (searchable && search.trim()) {
      const query = search.toLowerCase();
      result = result.filter((row) =>
        columns.some((col) => {
          const val = col.accessor ? getObjectProperty(row, col.accessor) : "";
          return String(val ?? "").toLowerCase().includes(query);
        })
      );
    }

    // Column filters
    const activeFilters = Object.entries(filters).filter(([, v]) => v !== "");
    if (activeFilters.length > 0) {
      result = result.filter((row) =>
        activeFilters.every(([key, val]) => {
          const col = columns.find((c) => c.key === key);
          if (!col?.accessor) return true;
          return String(getObjectProperty(row, col.accessor) ?? "").toLowerCase() === val.toLowerCase();
        })
      );
    }

    return result;
  }, [data, search, filters, columns, searchable]);

  const sortedData = useMemo(() => {
    if (!sort) return filteredData;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filteredData;

    const sorted = [...filteredData].sort((a, b) => {
      const av = getSortValue(a, col);
      const bv = getSortValue(b, col);
      const result = compareValues(av, bv);
      return sort.direction === "asc" ? result : -result;
    });
    return sorted;
  }, [filteredData, sort, columns]);

  const paginatedData = useMemo(() => {
    if (!pageSize || pageSize <= 0) return sortedData;
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const totalPages = pageSize > 0 ? Math.ceil(sortedData.length / pageSize) : 1;

  // --- Selection handlers ---
  const toggleSelect = useCallback(
    (key: string) => {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    },
    []
  );

  const toggleSelectAll = useCallback(() => {
    const pageKeys = paginatedData.map((r) => getRowKeyString(r, rowKey));
    const allSelected = pageKeys.every((k) => selectedKeys.has(k));
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      pageKeys.forEach((k) => {
        if (allSelected) next.delete(k);
        else next.add(k);
      });
      return next;
    });
  }, [paginatedData, rowKey, selectedKeys]);

  // Notify parent on selection change
  useEffect(() => {
    if (!onSelectionChange) return;
    const selected = data.filter((r) => selectedKeys.has(getRowKeyString(r, rowKey)));
    onSelectionChange(selected);
  }, [selectedKeys, data, rowKey, onSelectionChange]);

  // --- Build augmented columns for Table ---
  const augmentedColumns: Column<T>[] = useMemo(() => {
    const cols: Column<T>[] = [];

    // Selection column (prepend)
    if (selectable) {
      const pageKeys = paginatedData.map((r) => getRowKeyString(r, rowKey));
      const allOnPageSelected =
        pageKeys.length > 0 && pageKeys.every((k) => selectedKeys.has(k));
      const someOnPageSelected = pageKeys.some((k) => selectedKeys.has(k)) && !allOnPageSelected;

      cols.push({
        key: "__select__",
        header: "",
        width: "w-10",
        headerRender: () => (
          <input
            type="checkbox"
            checked={allOnPageSelected}
            ref={(el) => {
              if (el) el.indeterminate = someOnPageSelected;
            }}
            onChange={toggleSelectAll}
            aria-label="Select all rows on this page"
            className="w-4 h-4 rounded border-[#E4E6EB] text-[#0866FF] focus:ring-2 focus:ring-[#0866FF] focus:ring-offset-0 cursor-pointer"
          />
        ),
        render: (row) => {
          const key = getRowKeyString(row, rowKey);
          return (
            <input
              type="checkbox"
              checked={selectedKeys.has(key)}
              onChange={() => toggleSelect(key)}
              aria-label={`Select row ${key}`}
              className="w-4 h-4 rounded border-[#E4E6EB] text-[#0866FF] focus:ring-2 focus:ring-[#0866FF] focus:ring-offset-0 cursor-pointer"
              onClick={(e) => e.stopPropagation()}
            />
          );
        },
      });

    }

    // Sortable column headers (wrap original columns)
    columns.forEach((col) => {
      if (!col.sortable) {
        cols.push(col);
      } else {
        const isActive = sort?.key === col.key;
        const dir = sort?.direction;
        cols.push({
          ...col,
          header: col.header,
          render: col.render,
          accessor: col.accessor,
          hideOnMobile: col.hideOnMobile,
          align: col.align,
          width: col.width,
          key: col.key,
          // Custom header with sort button — extended via wrapper
          headerRender: () => (
            <button
              type="button"
              onClick={() => {
                if (isActive) {
                  setSort(dir === "asc" ? { key: col.key, direction: "desc" } : null);
                } else {
                  setSort({ key: col.key, direction: "asc" });
                }
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#65676B] uppercase tracking-wider hover:text-[#171717] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
            >
              {col.header}
              <span className="inline-flex flex-col">
                <svg
                  className={`w-2.5 h-2.5 ${isActive && dir === "asc" ? "text-[#0866FF]" : "text-[#65676B]/40"}`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M10 3l5 7H5l5-7z" />
                </svg>
                <svg
                  className={`w-2.5 h-2.5 -mt-0.5 ${isActive && dir === "desc" ? "text-[#0866FF]" : "text-[#65676B]/40"}`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M10 17l-5-7h10l-5 7z" />
                </svg>
              </span>
            </button>
          ),
        } as Column<T>);
      }
    });

    return cols;
  }, [columns, selectable, paginatedData, rowKey, selectedKeys, sort, toggleSelectAll, toggleSelect]);

  // --- Render ---
  const showNoResults =
    !loading && filteredData.length === 0 && data.length > 0 && (search || Object.keys(filters).length > 0);

  return (
    <div className={`w-full ${className}`}>
      {/* Toolbar: Search + Filters */}
      {(searchable || columns.some((c) => c.filter)) && (
        <div className="flex flex-wrap items-end gap-3 mb-4">
          {searchable && (
            <div className="flex-1 min-w-[200px]">
              <label htmlFor={`${uniqueId}-search`} className="sr-only">
                Search table
              </label>
              <div className="relative">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#65676B] pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  id={`${uniqueId}-search`}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E6EB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0866FF] focus:border-[#0866FF]"
                />
              </div>
            </div>
          )}

          {columns.filter((c) => c.filter).map((col) => (
            <div key={col.key} className="min-w-[160px]">
              <label htmlFor={`${uniqueId}-filter-${col.key}`} className="block text-xs font-medium text-[#65676B] mb-1">
                {col.header}
              </label>
              {col.filter?.type === "select" ? (
                <select
                  id={`${uniqueId}-filter-${col.key}`}
                  value={filters[col.key] || ""}
                  onChange={(e) => setFilters((p) => ({ ...p, [col.key]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E4E6EB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0866FF]"
                >
                  <option value="">All</option>
                  {col.filter.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={`${uniqueId}-filter-${col.key}`}
                  type="text"
                  value={filters[col.key] || ""}
                  onChange={(e) => setFilters((p) => ({ ...p, [col.key]: e.target.value }))}
                  placeholder={`Filter ${col.header.toLowerCase()}...`}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E4E6EB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0866FF]"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Table (children handle loading/empty) */}
      <Table
        columns={augmentedColumns}
        data={paginatedData}
        rowKey={rowKey}
        loading={loading}
      >
        {loading ? (
          <div className="text-center py-8 text-sm text-[#65676B]">Loading...</div>
        ) : showNoResults ? (
          noResultsContent || (
            <div className="text-center py-8 text-sm text-[#65676B]">
              No results match your search.
            </div>
          )
        ) : (
          emptyContent || (
            <div className="text-center py-8 text-sm text-[#65676B]">No data available.</div>
          )
        )}
      </Table>

      {/* Pagination */}
      {pageSize > 0 && sortedData.length > 0 && (
        <div className="mt-4">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalResults={sortedData.length}
            itemsPerPage={pageSize}
          />
        </div>
      )}
    </div>
  );
}