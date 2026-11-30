import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatThaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";

interface ExpiringTableProps {
  items: DashboardSummary["upcomingExpirations"];
}

export function ExpiringTable({ items }: ExpiringTableProps) {
  return (
    <div className="surface-card overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">
          Upcoming Expirations (30 Days)
        </h2>
        <Link
          href="/alerts"
          className="text-xs font-medium text-indigo-300 hover:text-indigo-200"
        >
          Manage Alerts →
        </Link>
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
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs text-slate-200"
                >
                  No items expiring within 30 days
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={`${item.target_type}-${item.id}`}
                  className="hover:bg-slate-800/35 transition-colors"
                >
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        item.target_type === "HARDWARE_WARRANTY"
                          ? "indigo"
                          : "purple"
                      }
                    >
                      {item.target_type === "HARDWARE_WARRANTY"
                        ? "Hardware"
                        : "Software"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-100">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-200">{item.subtitle}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-100">
                    {formatThaiDate(item.expiry_date)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        item.days_remaining <= 7
                          ? "rose"
                          : item.days_remaining <= 15
                            ? "amber"
                            : "sky"
                      }
                    >
                      {item.days_remaining}d
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={
                        item.target_type === "HARDWARE_WARRANTY"
                          ? `/hardware/${item.id}`
                          : `/licenses/${item.id}`
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                    >
                      View <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
