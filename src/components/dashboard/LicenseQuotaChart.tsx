"use client";

import { KeyRound } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { DashboardSummary } from "@/types/itam";

interface LicenseQuotaChartProps {
  data: DashboardSummary["licenseQuotaBreakdown"];
}

export function LicenseQuotaChart({ data }: LicenseQuotaChartProps) {
  const totalAssigned = data.reduce((sum, d) => sum + d.assigned_seats, 0);
  const totalAvailable = data.reduce((sum, d) => sum + d.available_seats, 0);

  const chartData = data.map((d) => ({
    name:
      d.license_name.length > 24
        ? `${d.license_name.slice(0, 24)}…`
        : d.license_name,
    assigned: d.assigned_seats,
    available: d.available_seats,
  }));

  return (
    <div className="surface-card p-5 h-full flex flex-col justify-between">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-sky-200/80 bg-sky-100/80 p-2 text-sky-700">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              License Quota Utilization
            </h3>
            <p className="text-xs text-slate-600">
              Assigned vs. available seats across active licenses
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-100/75 px-2.5 py-0.5 font-medium text-sky-900">
            <span className="h-2 w-2 rounded-full bg-[#0284c7]" />
            Assigned: {totalAssigned}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/85 bg-white/70 px-2.5 py-0.5 font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-slate-300" />
            Available: {totalAvailable}
          </span>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-600">
          No active licenses found
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={{ stroke: "#cbd5e1" }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={165}
                tick={{ fontSize: 12, fill: "#334155" }}
                axisLine={{ stroke: "#cbd5e1" }}
              />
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
                cursor={{ fill: "rgba(14, 165, 233, 0.08)" }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#334155" }} />
              <Bar
                dataKey="assigned"
                stackId="a"
                fill="#0284c7"
                name="Assigned"
              />
              <Bar
                dataKey="available"
                stackId="a"
                fill="#bfc5cdff"
                name="Available"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
