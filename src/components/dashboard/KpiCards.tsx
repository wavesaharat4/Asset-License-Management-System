"use client";

import { HardDrive, KeyRound, Clock, TrendingDown } from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatTHB } from "@/lib/utils";

interface KpiCardsProps {
  kpis: DashboardSummary["kpis"];
}

export function KpiCards({ kpis }: KpiCardsProps) {
  const utilizationClamped = Math.min(
    100,
    Math.max(0, kpis.licenseUtilizationPct)
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Active Hardware */}
      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            Active Hardware
          </span>
          <div className="rounded-xl bg-sky-100/80 border border-sky-200/80 p-2 text-sky-700">
            <HardDrive className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpis.totalActiveHardware}
          </span>
          <span className="text-xs font-medium text-slate-600">units</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-100/75 px-2.5 py-0.5 text-xs font-medium text-amber-800 tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Maintenance: {kpis.hardwareInMaintain}
          </span>
        </div>
      </div>

      {/* License Utilization */}
      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            License Utilization
          </span>
          <div className="rounded-xl bg-teal-100/80 border border-teal-200/80 p-2 text-teal-700">
            <KeyRound className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpis.licenseUtilizationPct}%
          </span>
          <span className="text-xs text-slate-600 tabular-nums">
            ({kpis.assignedLicenseSeats}/{kpis.totalLicenseSeats} seats)
          </span>
        </div>
        <div className="mt-3 space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/80 border border-slate-200/60">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-300"
              style={{ width: `${utilizationClamped}%` }}
            />
          </div>
        </div>
      </div>

      {/* Expiring in 30 Days */}
      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            Expiring in 30 Days
          </span>
          <div className="rounded-xl bg-amber-100/80 border border-amber-200/80 p-2 text-amber-700">
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-amber-700 tabular-nums">
            {kpis.expiringWithin30Days}
          </span>
          <span className="text-xs font-medium text-slate-600">items</span>
        </div>
        <div className="mt-3 text-xs text-slate-600">
          Hardware warranties &amp; software renewals
        </div>
      </div>

      {/* Unused Expiring Seats */}
      <div className="rounded-2xl border border-rose-200/85 bg-rose-50/65 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.05)] p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-rose-800">
            Unused Expiring Seats
          </span>
          <div className="rounded-xl bg-rose-100/80 border border-rose-200/80 p-2 text-rose-700">
            <TrendingDown className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-rose-700 tabular-nums">
            {kpis.unusedSeatsExpiringSoon}
          </span>
          <span className="text-xs font-medium text-rose-700">seats</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-full border border-rose-200/85 bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-rose-800 tabular-nums">
            Est. waste {formatTHB(kpis.estimatedUnusedValue)}
          </span>
          <span className="text-xs text-rose-800 tabular-nums">
            ({kpis.sunkCostLicenseCount} contracts)
          </span>
        </div>
      </div>
    </div>
  );
}
