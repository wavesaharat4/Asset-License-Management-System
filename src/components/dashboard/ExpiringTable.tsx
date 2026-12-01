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

type ExpiryFilter = "ALL" | "HARDWARE_WARRANTY" | "SOFTWARE_LICENSE";

export function ExpiringTable({ items }: ExpiringTableProps) {
  const [filter, setFilter] = useState<ExpiryFilter>("ALL");

  const hwCount = useMemo(
    () => items.filter((i) => i.target_type === "HARDWARE_WARRANTY").length,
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
    <div className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-[#121a2e] shadow-sm">
      <div className="h-1 w-full bg-amber-500" />

      <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/15 p-2 text-amber-300">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Upcoming Expirations (30 Days)
            </h2>
            <p className="text-xs text-slate-300">
              รายการประกันฮาร์ดแวร์และสัญญาซอฟต์แวร์ที่กำลังจะหมดอายุ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#0b1120] p-1 text-xs">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "ALL"
                  ? "bg-amber-500/25 text-amber-200 border border-amber-400/35"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("HARDWARE_WARRANTY")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "HARDWARE_WARRANTY"
                  ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/35"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Hardware ({hwCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("SOFTWARE_LICENSE")}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                filter === "SOFTWARE_LICENSE"
                  ? "bg-violet-500/25 text-violet-200 border border-violet-400/35"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Software ({swCount})
            </button>
          </div>

          <Link
            href="/alerts"
            className="rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25 transition-colors"
          >
            Manage Alerts →
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#0d1322] border-b border-slate-800 text-xs font-medium text-slate-200">
            <tr>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Expiry Date</th>
              <th className="px-4 py-3">Remaining</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {paginatedItems.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs text-slate-300"
                >
                  No items expiring within 30 days
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                const isHw = item.target_type === "HARDWARE_WARRANTY";
                return (
                  <tr
                    key={`${item.target_type}-${item.id}`}
                    className="hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Badge variant={isHw ? "sky" : "purple"}>
                        {isHw ? "Hardware" : "Software"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="text-xs text-slate-300">
                        {item.subtitle}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-100 whitespace-nowrap">
                      {formatThaiDate(item.expiry_date)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          item.days_remaining <= 7
                            ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                            : item.days_remaining <= 15
                              ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                              : "border-sky-400/40 bg-sky-500/15 text-sky-200"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            item.days_remaining <= 7
                              ? "bg-rose-400"
                              : item.days_remaining <= 15
                                ? "bg-amber-400"
                                : "bg-sky-400"
                          }`}
                        />
                        {item.days_remaining}d left
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={
                          isHw ? `/hardware/${item.id}` : `/licenses/${item.id}`
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20 hover:border-indigo-400/40 transition-colors"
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
