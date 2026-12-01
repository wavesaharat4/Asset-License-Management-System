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
    <div className="relative overflow-hidden rounded-2xl border border-violet-500/25 bg-[#121a2e] p-5 shadow-sm h-full flex flex-col justify-between">
      <div className="absolute inset-x-0 top-0 h-1 bg-violet-500" />

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-violet-400/30 bg-violet-500/15 p-2 text-violet-300">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              License Quota Utilization
            </h2>
            <p className="text-xs text-slate-300">
              Assigned vs. available seats across active licenses
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 font-medium text-violet-200">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            Assigned: {totalAssigned}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/60 bg-slate-800/80 px-2.5 py-0.5 font-medium text-slate-200">
            <span className="h-2 w-2 rounded-full bg-slate-500" />
            Available: {totalAvailable}
          </span>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-300">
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
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#cbd5e1" }}
                axisLine={{ stroke: "#475569" }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={165}
                tick={{ fontSize: 12, fill: "#f8fafc" }}
                axisLine={{ stroke: "#475569" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#475569",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
                cursor={{ fill: "rgba(139, 92, 246, 0.12)" }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#f1f5f9" }} />
              <Bar
                dataKey="assigned"
                stackId="a"
                fill="#8b5cf6"
                name="Assigned"
              />
              <Bar
                dataKey="available"
                stackId="a"
                fill="#334155"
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
