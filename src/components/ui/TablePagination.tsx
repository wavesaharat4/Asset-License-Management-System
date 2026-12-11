"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

export const DEFAULT_PAGE_SIZE_OPTIONS = [5, 10, 20, 50, 100];

export function usePagination<T>(items: T[], defaultPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  function handleSetPageSize(size: number) {
    setPageSize(size);
    setPage(1);
  }

  return {
    page: safePage,
    setPage,
    pageSize,
    setPageSize: handleSetPageSize,
    totalItems,
    totalPages,
    paginatedItems,
  };
}

interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: number[];
}

function buildPageTokens(
  current: number,
  total: number
): Array<number | "ellipsis-left" | "ellipsis-right"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const tokens: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];

  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) tokens.push("ellipsis-left");

  for (let p = left; p <= right; p += 1) {
    tokens.push(p);
  }

  if (right < total - 1) tokens.push("ellipsis-right");

  tokens.push(total);
  return tokens;
}

export function TablePagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
}: TablePaginationProps) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const tokens = buildPageTokens(page, totalPages);
  const effectiveOptions = Array.from(
    new Set([...pageSizeOptions, pageSize])
  ).sort((a, b) => a - b);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Showing <strong className="text-slate-900 tabular-nums">{start}</strong>–
          <strong className="text-slate-900 tabular-nums">{end}</strong> of{" "}
          <strong className="text-slate-900 tabular-nums">{totalItems}</strong>
        </span>

        <label className="inline-flex items-center gap-2">
          <span className="text-slate-600">Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="h-8 min-w-[64px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 tabular-nums transition-colors hover:border-slate-300 focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/25"
          >
            {effectiveOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          aria-label="First page"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/90 bg-white/85 backdrop-blur-sm text-slate-700 shadow-sm hover:border-slate-400 hover:bg-white hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/90 bg-white/85 backdrop-blur-sm text-slate-700 shadow-sm hover:border-slate-400 hover:bg-white hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {tokens.map((token) =>
          typeof token === "number" ? (
            <button
              key={token}
              type="button"
              onClick={() => onPageChange(token)}
              aria-current={token === page ? "page" : undefined}
              className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-medium tabular-nums transition-colors ${
                token === page
                  ? "bg-blue-600 text-white border border-blue-600"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {token}
            </button>
          ) : (
            <span
              key={token}
              className="inline-flex h-8 min-w-[24px] items-center justify-center text-slate-600"
            >
              …
            </span>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/90 bg-white/85 backdrop-blur-sm text-slate-700 shadow-sm hover:border-slate-400 hover:bg-white hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          aria-label="Last page"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/90 bg-white/85 backdrop-blur-sm text-slate-700 shadow-sm hover:border-slate-400 hover:bg-white hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
