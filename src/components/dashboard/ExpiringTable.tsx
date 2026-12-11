"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, ExternalLink } from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatThaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";

interface ExpiringTableProps {
  items: DashboardSummary["upcomingExpirations"];
}

type ExpiryFilter =
  | "ALL"
  | "HARDWARE_WARRANTY"
  | "OFFICE_ASSET_WARRANTY"
  | "SOFTWARE_LICENSE";

export function ExpiringTable({ items }: ExpiringTableProps) {
  const [filter, setFilter] = useState<ExpiryFilter>("ALL");

  const hwCount = useMemo(
    () => items.filter((i) => i.target_type === "HARDWARE_WARRANTY").length,
    [items]
  );
  const officeCount = useMemo(
    () => items.filter((i) => i.target_type === "OFFICE_ASSET_WARRANTY").length,
    [items]
  );
  const swCount = useMemo(
    () => items.filter((i) => i.target_type === "SOFTWARE_LICENSE").length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === "ALL") return items;
    return items.filter((i) => i.target_type === filter);
  }, [items, filter]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems,
  } = usePagination(filteredItems, 5);

  return (
    <div className="surface-card overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-amber-600">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Upcoming Expirations (30 Days)
            </h3>
            <p className="text-xs text-slate-500">
              Hardware, office asset warranties, and software contracts expiring within 30 days
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-xs tabular-nums">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "ALL"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("HARDWARE_WARRANTY")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "HARDWARE_WARRANTY"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Hardware ({hwCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("OFFICE_ASSET_WARRANTY")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "OFFICE_ASSET_WARRANTY"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Office Assets ({officeCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("SOFTWARE_LICENSE")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "SOFTWARE_LICENSE"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Software ({swCount})
            </button>
          </div>

          <Link
            href="/alerts"
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            Manage Alerts →
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] table-fixed text-left text-sm">
          <thead className="bg-slate-50/70 border-b border-slate-100 text-xs font-medium text-slate-600">
            <tr>
              <th className="w-[136px] px-4 py-3">Type</th>
              <th className="px-4 py-3">Item</th>
              <th className="w-[136px] px-4 py-3">Expiry Date</th>
              <th className="w-[130px] px-4 py-3">Remaining</th>
              <th className="w-[100px] px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedItems.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs text-slate-500"
                >
                  No items expiring within 30 days
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                const isHw = item.target_type === "HARDWARE_WARRANTY";
                const isOffice = item.target_type === "OFFICE_ASSET_WARRANTY";
                return (
                  <tr
                    key={`${item.target_type}-${item.id}`}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Badge
                        variant={isHw ? "sky" : isOffice ? "emerald" : "indigo"}
                      >
                        {isHw ? "Hardware" : isOffice ? "Office Asset" : "Software"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 min-w-0">
                      <div className="font-medium text-slate-900 truncate" title={item.name}>
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate" title={item.subtitle}>
                        {item.subtitle}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {formatThaiDate(item.expiry_date)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                          item.days_remaining <= 7
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : item.days_remaining <= 15
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-sky-200 bg-sky-50 text-sky-700"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            item.days_remaining <= 7
                              ? "bg-rose-500"
                              : item.days_remaining <= 15
                                ? "bg-amber-500"
                                : "bg-sky-500"
                          }`}
                        />
                        {item.days_remaining}d left
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={
                          isHw || isOffice
                            ? `/hardware/${item.id}`
                            : `/licenses/${item.id}`
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors"
                      >
                        View <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalItems={totalItems}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[5, 10, 20, 50]}
      />
    </div>
  );
}
