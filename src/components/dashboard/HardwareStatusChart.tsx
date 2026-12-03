"use client";

import { HardDrive } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { DashboardSummary, HardwareLifecycleStatus } from "@/types/itam";

interface HardwareStatusChartProps {
  data: DashboardSummary["hardwareStatusBreakdown"];
}

const STATUS_META: Record<
  HardwareLifecycleStatus,
  {
    label: string;
    shortLabel: string;
    color: string;
    cardClass: string;
    textClass: string;
  }
> = {
  IN_USE: {
    label: "In Use (กำลังใช้งาน)",
    shortLabel: "In Use",
    color: "#0ea5e9",
    cardClass: "border-sky-200/80 bg-sky-50/70 backdrop-blur-sm",
    textClass: "text-sky-800",
  },
  IN_STOCK: {
    label: "In Stock (พร้อมจ่าย)",
    shortLabel: "In Stock",
    color: "#14b8a6",
    cardClass: "border-teal-200/80 bg-teal-50/70 backdrop-blur-sm",
    textClass: "text-teal-800",
  },
  MAINTENANCE: {
    label: "Maintenance (ส่งซ่อม)",
    shortLabel: "Maintenance",
    color: "#f59e0b",
    cardClass: "border-amber-200/80 bg-amber-50/70 backdrop-blur-sm",
    textClass: "text-amber-800",
  },
  RETIRED: {
    label: "Retired (ปลดระวาง)",
    shortLabel: "Retired",
    color: "#64748b",
    cardClass: "border-white/85 bg-white/60 backdrop-blur-sm",
    textClass: "text-slate-700",
  },
};

export function HardwareStatusChart({ data }: HardwareStatusChartProps) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const chartData = data
    .filter((item) => item.count > 0)
    .map((item) => ({
      name: STATUS_META[item.status].label,
      value: item.count,
      color: STATUS_META[item.status].color,
    }));

  return (
    <div className="surface-card p-5 flex flex-col justify-between h-full">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-sky-200/80 bg-sky-100/80 p-2 text-sky-700">
            <HardDrive className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Hardware Status Breakdown
            </h3>
            <p className="text-xs text-slate-600">
              สัดส่วนสถานะอุปกรณ์ฮาร์ดแวร์ทั้งหมด
            </p>
          </div>
        </div>
      </div>

      {total === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-600">
          No hardware assets found
        </div>
      ) : (
        <div className="relative h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={88}
                paddingAngle={4}
                stroke="none"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(255, 255, 255, 0.9)",
                  backdropFilter: "blur(12px)",
                  borderColor: "rgba(255, 255, 255, 0.9)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#0f172a",
                  boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {total}
            </span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-600">
              Total Units
            </span>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {data.map((item) => {
          const meta = STATUS_META[item.status];
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div
              key={item.status}
              className={`rounded-xl border px-3 py-2.5 space-y-1.5 ${meta.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span
                    className={`text-xs font-medium truncate ${meta.textClass}`}
                  >
                    {meta.shortLabel}
                  </span>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-xs font-bold text-slate-900">
                    {item.count}
                  </span>
                  <span className="ml-1 text-[11px] text-slate-600">
                    ({pct}%)
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: meta.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
