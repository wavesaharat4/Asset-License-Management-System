"use client";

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
  const chartData = data.map((d) => ({
    name:
      d.license_name.length > 24
        ? `${d.license_name.slice(0, 24)}…`
        : d.license_name,
    assigned: d.assigned_seats,
    available: d.available_seats,
  }));

  return (
    <div className="surface-card p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-white">
          License Quota Utilization
        </h2>
        <p className="text-xs text-slate-200">
          Assigned vs. available seats across active licenses
        </p>
      </div>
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
              cursor={{ fill: "rgba(99, 102, 241, 0.12)" }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", color: "#f1f5f9" }} />
            <Bar
              dataKey="assigned"
              stackId="a"
              fill="#6366f1"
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
    </div>
  );
}
