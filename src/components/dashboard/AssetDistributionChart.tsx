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

const HARDWARE_PALETTE = ["#06b6d4", "#38bdf8", "#3b82f6", "#6366f1"];
const SOFTWARE_PALETTE = ["#a855f7", "#c084fc", "#d946ef", "#ec4899"];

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
    <div className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-[#121a2e] p-5 shadow-sm flex flex-col justify-between h-full">
      <div className="absolute inset-x-0 top-0 h-1 bg-indigo-500" />

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 p-2 text-indigo-300">
            {mode === "department" ? (
              <Building2 className="h-4 w-4" />
            ) : (
              <Layers className="h-4 w-4" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Asset Distribution (
              {mode === "department" ? "By Department" : "By Category"})
            </h2>
            <p className="text-xs text-slate-300">
              {mode === "department"
                ? "เปรียบเทียบฮาร์ดแวร์และสิทธิ์ซอฟต์แวร์แยกตามแผนก"
                : "จำนวนรายการฮาร์ดแวร์และซอฟต์แวร์แยกตามหมวดหมู่"}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#0b1120] p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("department")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              mode === "department"
                ? "bg-sky-600 text-white shadow-sm"
                : "text-slate-300 hover:text-white"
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
                ? "bg-violet-600 text-white shadow-sm"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Category
          </button>
        </div>
      </div>

      {!hasData ? (
        <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-300">
          No distribution data available
        </div>
      ) : mode === "department" ? (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={deptData}
              margin={{ top: 5, right: 16, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#e2e8f0" }}
                axisLine={{ stroke: "#475569" }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#cbd5e1" }}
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
                dataKey="hardware"
                fill="#38bdf8"
                name="Hardware"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="licenses"
                fill="#a855f7"
                name="Licenses"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-end gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-0.5 font-medium text-cyan-200">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Hardware
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-500/30 bg-fuchsia-500/15 px-2.5 py-0.5 font-medium text-fuchsia-200">
              <span className="h-2 w-2 rounded-full bg-fuchsia-400" />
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
                  width={155}
                  tick={{ fontSize: 11, fill: "#f8fafc" }}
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
