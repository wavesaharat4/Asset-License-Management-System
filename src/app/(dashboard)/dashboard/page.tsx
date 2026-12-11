"use client";

import { useEffect, useState } from "react";
import type { DashboardSummary } from "@/types/itam";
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
    <div className="page-shell">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Overview of hardware assets, office furniture, software license quotas, and upcoming renewals
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="surface-card p-12 text-center text-sm text-slate-500">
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
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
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

          {/* Section 3: Software License Quotas (Full Width) */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Software License Quotas
            </h2>

            <LicenseQuotaChart data={summary.licenseQuotaBreakdown} />
          </section>

          {/* Section 4: Upcoming Expirations */}
          <section className="space-y-3">
            <ExpiringTable items={summary.upcomingExpirations} />
          </section>
        </>
      ) : null}
    </div>
  );
}
