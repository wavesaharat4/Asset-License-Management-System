"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  HardDrive,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatThaiDate, formatTHB } from "@/lib/utils";
import { getCached, setCached } from "@/lib/client-cache";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { HardwareStatusChart } from "@/components/dashboard/HardwareStatusChart";
import { AssetDistributionChart } from "@/components/dashboard/AssetDistributionChart";
import { LicenseQuotaChart } from "@/components/dashboard/LicenseQuotaChart";
import { ExpiringTable } from "@/components/dashboard/ExpiringTable";

const DASHBOARD_CACHE_KEY = "/api/dashboard";

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(
    () => getCached<DashboardSummary>(DASHBOARD_CACHE_KEY) ?? null
  );
  const [loading, setLoading] = useState(
    () => !getCached<DashboardSummary>(DASHBOARD_CACHE_KEY)
  );
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load dashboard");
      setSummary(data);
      setCached(DASHBOARD_CACHE_KEY, data);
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
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            ภาพรวมทรัพย์สินฮาร์ดแวร์ โควตาซอฟต์แวร์ไลเซนส์ และสัญญาใกล้หมดอายุ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/hardware" className="btn-secondary text-xs">
            <HardDrive className="h-3.5 w-3.5 text-slate-600" />
            Hardware
          </Link>
          <Link href="/licenses" className="btn-secondary text-xs">
            <KeyRound className="h-3.5 w-3.5 text-slate-600" />
            Licenses
          </Link>
          <Link href="/alerts" className="btn-secondary text-xs">
            <BellRing className="h-3.5 w-3.5 text-slate-600" />
            Alerts
          </Link>
          <button
            type="button"
            onClick={loadDashboard}
            className="btn-primary text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200/85 bg-rose-50/80 backdrop-blur-md px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="surface-card p-12 text-center text-sm text-slate-600">
          Loading dashboard...
        </div>
      ) : summary ? (
        <>
          {/* Section 1: Overview KPIs */}
          <section className="space-y-3">
            <KpiCards kpis={summary.kpis} />
          </section>

          {/* Section 2: Hardware & Asset Distribution */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Hardware &amp; Asset Distribution
            </h2>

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
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Software Licenses &amp; Cost Optimization
            </h2>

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
                <div className="lg:col-span-4 rounded-2xl border border-rose-200/85 bg-rose-50/65 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.05)] p-5 flex flex-col gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="rounded-xl border border-rose-200/80 bg-rose-100/80 p-2 text-rose-700 shrink-0">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-rose-950">
                        Sunk Cost Alerts
                      </h3>
                      <p className="text-xs text-rose-800">
                        สิทธิ์ว่างใกล้หมดสัญญา แนะนำปรับลดโควตาก่อนต่ออายุ
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 overflow-y-auto max-h-72 pr-0.5">
                    {summary.sunkCostAlerts.map((item) => (
                      <Link
                        key={item.id}
                        href={`/licenses/${item.id}`}
                        className="block rounded-xl border border-white/85 bg-white/75 backdrop-blur-sm hover:bg-white/95 hover:border-rose-200/90 px-3.5 py-2.5 transition-colors shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {item.license_name}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                              Unused{" "}
                              <strong className="text-amber-800">
                                {item.unused_seats}/{item.total_seats}
                              </strong>{" "}
                              seats · Exp {formatThaiDate(item.expiry_date)} (
                              {item.days_remaining}d)
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full border border-rose-200/85 bg-rose-100/80 px-2 py-0.5 text-xs font-semibold text-rose-800 tabular-nums">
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
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Upcoming Expirations &amp; Renewals
            </h2>

            <ExpiringTable items={summary.upcomingExpirations} />
          </section>
        </>
      ) : null}
    </div>
  );
}
