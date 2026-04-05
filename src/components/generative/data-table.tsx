"use client";

import { useState } from "react";
import { z } from "zod";

export const DataTablePropsSchema = z.object({
  title: z
    .string()
    .optional()
    .describe("Title for the table, e.g. 'Top Programming Languages'"),
  columns: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
      })
    )
    .describe(
      "Column definitions. 'key' matches row data keys, 'label' is the display header"
    ),
  rows: z
    .array(z.record(z.string(), z.union([z.string(), z.number()])))
    .describe("Array of row objects. Keys must match column 'key' values"),
});

type DataTableProps = Partial<z.infer<typeof DataTablePropsSchema>>;

type SortDirection = "asc" | "desc";

export function DataTable({ title, columns, rows }: DataTableProps) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  // Skeleton state
  if (!columns || !rows) {
    return (
      <div className="w-full overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-700">
        {title && (
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-700">
            <div className="h-5 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </div>
        )}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800">
              {Array.from({ length: 3 }).map((_, i) => (
                <th key={i} className="px-4 py-3 text-left">
                  <div className="h-4 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 3 }).map((_, rowIdx) => (
              <tr
                key={rowIdx}
                className="border-b border-zinc-100 dark:border-zinc-800"
              >
                {Array.from({ length: 3 }).map((_, colIdx) => (
                  <td key={colIdx} className="px-4 py-3">
                    <div className="h-4 w-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-700/50" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Sort rows
  const sortedRows = [...rows];
  if (sortKey) {
    sortedRows.sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];

      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      let comparison: number;
      if (typeof aVal === "number" && typeof bVal === "number") {
        comparison = aVal - bVal;
      } else {
        comparison = String(aVal).localeCompare(String(bVal));
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });
  }

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-700">
      {title && (
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">
          <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            {title}
          </h3>
        </div>
      )}
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800">
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer select-none hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
              >
                <span className="inline-flex items-center gap-1">
                  {col.label}
                  {sortKey === col.key && (
                    <span className="text-xs">
                      {sortDirection === "asc" ? "▲" : "▼"}
                    </span>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedRows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400"
              >
                No data available
              </td>
            </tr>
          ) : (
            sortedRows.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className={`border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 transition-colors ${
                  rowIdx % 2 === 1
                    ? "bg-zinc-50/50 dark:bg-zinc-800/20"
                    : "bg-white dark:bg-zinc-900"
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className="px-4 py-3 text-zinc-800 dark:text-zinc-200"
                  >
                    {row[col.key] != null ? String(row[col.key]) : ""}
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
