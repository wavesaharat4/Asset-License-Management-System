"use client";

import { useState } from "react";
import { Building2, Layers } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardSummary } from "@/types/itam";

interface AssetDistributionChartProps {
  byDepartment: DashboardSummary["assetsByDepartment"];
  byCategory: DashboardSummary["assetsByCategory"];
}

const HARDWARE_PALETTE = ["#0f172a", "#0284c7", "#0ea5e9", "#38bdf8"];
const SOFTWARE_PALETTE = ["#14b8a6", "#0d9488", "#f59e0b", "#fb7185"];

export function AssetDistributionChart({
  byDepartment,
  byCategory,
}: AssetDistributionChartProps) {
  const [mode, setMode] = useState<"department" | "category">("department");

  const deptData = byDepartment.map((d) => ({
    name:
      d.department.length > 18
        ? `${d.department.slice(0, 18)}…`
        : d.department,
    hardware: d.hardware_count,
    licenses: d.license_count,
  }));

  let hwColorIdx = 0;
  let swColorIdx = 0;
  const categoryData = byCategory.map((c) => {
    const color =
      c.category_type === "HARDWARE"
        ? HARDWARE_PALETTE[hwColorIdx++ % HARDWARE_PALETTE.length]
        : SOFTWARE_PALETTE[swColorIdx++ % SOFTWARE_PALETTE.length];
    return {
      name:
        c.category_name.length > 22
          ? `${c.category_name.slice(0, 22)}…`
          : c.category_name,
      count: c.count,
      type: c.category_type,
      color,
    };
  });

  const hasData =
    mode === "department" ? deptData.length > 0 : categoryData.length > 0;

  return (
    <div className="surface-card p-5 flex flex-col justify-between h-full">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-teal-200/80 bg-teal-100/80 p-2 text-teal-700">
            {mode === "department" ? (
              <Building2 className="h-4 w-4" />
            ) : (
              <Layers className="h-4 w-4" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Asset Distribution (
              {mode === "department" ? "By Department" : "By Category"})
            </h3>
            <p className="text-xs text-slate-500">
              {mode === "department"
                ? "Compare hardware units and software seats across departments"
                : "Total hardware and software items grouped by category"}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-300/85 bg-white/70 backdrop-blur-md p-1 text-xs shadow-sm">
          <button
            type="button"
            onClick={() => setMode("department")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              mode === "department"
                ? "bg-slate-900/90 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Department
          </button>
          <button
            type="button"
            onClick={() => setMode("category")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              mode === "category"
                ? "bg-slate-900/90 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Category
          </button>
        </div>
      </div>

      {!hasData ? (
        <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-600">
          No distribution data available
        </div>
      ) : mode === "department" ? (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={deptData}
              margin={{ top: 5, right: 16, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={{ stroke: "#cbd5e1" }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#475569" }}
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
                dataKey="hardware"
                fill="#0284c7"
                name="Hardware"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="licenses"
                fill="#14b8a6"
                name="Licenses"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-end gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-100/80 px-2.5 py-0.5 font-medium text-sky-800">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              Hardware
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/80 bg-teal-100/80 px-2.5 py-0.5 font-medium text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              Software
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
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
                  width={155}
                  tick={{ fontSize: 11, fill: "#334155" }}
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
                <Bar dataKey="count" name="Items" radius={[0, 6, 6, 0]}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
