"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatThaiDate, formatTHB } from "@/lib/utils";
import { KpiCards } from "@/components/dashboard/KpiCards";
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="text-sm text-slate-200 mt-0.5">
            Hardware, license utilization, and upcoming expirations
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="btn-secondary text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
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
          <KpiCards kpis={summary.kpis} />

          {summary.sunkCostAlerts.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Sunk Cost Alert — สิทธิ์ว่างใกล้หมดสัญญา (แนะนำปรับลดโควตาก่อนต่ออายุ)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {summary.sunkCostAlerts.map((item) => (
                  <Link
                    key={item.id}
                    href={`/licenses/${item.id}`}
                    className="rounded-lg border border-slate-700 bg-[#0f1628] hover:border-amber-400/50 px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">
                        {item.license_name}
                      </div>
                      <div className="text-[11px] text-slate-200">
                        Unused {item.unused_seats}/{item.total_seats} seats · Exp{" "}
                        {formatThaiDate(item.expiry_date)} ({item.days_remaining}d)
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-rose-300">
                        ~{formatTHB(item.estimated_waste)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <LicenseQuotaChart data={summary.licenseQuotaBreakdown} />

          <ExpiringTable items={summary.upcomingExpirations} />
        </>
      ) : null}
    </div>
  );
}
