"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
} from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatThaiDate, formatTHB } from "@/lib/utils";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { HardwareStatusChart } from "@/components/dashboard/HardwareStatusChart";
import { AssetDistributionChart } from "@/components/dashboard/AssetDistributionChart";
import { LicenseQuotaChart } from "@/components/dashboard/LicenseQuotaChart";
import { ExpiringTable } from "@/components/dashboard/ExpiringTable";

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load dashboard");
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-[#121a2e] p-5 sm:p-6 shadow-sm">
        <div className="absolute inset-x-0 top-0 h-1 bg-indigo-500" />
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="rounded-xl border border-indigo-400/35 bg-indigo-500/20 p-2.5 text-indigo-200 shrink-0">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                ITAM Command Center
              </h1>
              <p className="text-sm text-slate-200 mt-0.5">
                ภาพรวมทรัพย์สินฮาร์ดแวร์ โควตาซอฟต์แวร์ไลเซนส์ การกระจายตัวตามแผนก และสัญญาใกล้หมดอายุ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/hardware"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
            >
              <HardDrive className="h-3.5 w-3.5" />
              Hardware
            </Link>
            <Link
              href="/licenses"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition-colors"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Licenses
            </Link>
            <Link
              href="/alerts"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors"
            >
              <BellRing className="h-3.5 w-3.5" />
              Alerts
            </Link>
            <button
              type="button"
              onClick={loadDashboard}
              className="btn-secondary rounded-xl text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="surface-card p-12 text-center text-sm text-slate-200">
          Loading dashboard...
        </div>
      ) : summary ? (
        <>
          {/* Section 1: Overview KPIs */}
          <section className="space-y-3">
            <KpiCards kpis={summary.kpis} />
          </section>

          {/* Section 2: Hardware & Asset Distribution */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-200">
                <HardDrive className="h-3.5 w-3.5" />
                Hardware &amp; Asset Distribution
              </span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5">
                <HardwareStatusChart data={summary.hardwareStatusBreakdown} />
              </div>
              <div className="lg:col-span-7">
                <AssetDistributionChart
                  byDepartment={summary.assetsByDepartment}
                  byCategory={summary.assetsByCategory}
                />
              </div>
            </div>
          </section>

          {/* Section 3: Software Licenses & Cost Optimization */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-200">
                <KeyRound className="h-3.5 w-3.5" />
                Software Licenses &amp; Cost Optimization
              </span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div
                className={
                  summary.sunkCostAlerts.length > 0
                    ? "lg:col-span-8"
                    : "lg:col-span-12"
                }
              >
                <LicenseQuotaChart data={summary.licenseQuotaBreakdown} />
              </div>

              {summary.sunkCostAlerts.length > 0 && (
                <div className="lg:col-span-4 relative overflow-hidden rounded-2xl border border-rose-500/35 bg-[#1b1424] p-5 shadow-sm flex flex-col gap-3">
                  <div className="absolute inset-x-0 top-0 h-1 bg-rose-500" />
                  <div className="flex items-start gap-2.5">
                    <div className="rounded-xl border border-rose-400/35 bg-rose-500/20 p-2 text-rose-200 shrink-0">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-rose-100">
                        Sunk Cost Alerts
                      </h2>
                      <p className="text-xs text-rose-200/80">
                        สิทธิ์ว่างใกล้หมดสัญญา แนะนำปรับลดโควตาก่อนต่ออายุ
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 overflow-y-auto max-h-72 pr-0.5">
                    {summary.sunkCostAlerts.map((item) => (
                      <Link
                        key={item.id}
                        href={`/licenses/${item.id}`}
                        className="block rounded-xl border border-rose-500/25 bg-[#0f1628]/90 hover:border-rose-400/55 hover:bg-rose-950/25 px-3.5 py-2.5 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.license_name}
                            </div>
                            <div className="text-[11px] text-slate-300 mt-0.5">
                              Unused{" "}
                              <strong className="text-amber-200">
                                {item.unused_seats}/{item.total_seats}
                              </strong>{" "}
                              seats · Exp {formatThaiDate(item.expiry_date)} (
                              {item.days_remaining}d)
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full border border-rose-400/35 bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-200">
                            ~{formatTHB(item.estimated_waste)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Section 4: Upcoming Expirations & Renewals */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200">
                <CalendarClock className="h-3.5 w-3.5" />
                Upcoming Expirations &amp; Renewals
              </span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <ExpiringTable items={summary.upcomingExpirations} />
          </section>
        </>
      ) : null}
    </div>
  );
}
