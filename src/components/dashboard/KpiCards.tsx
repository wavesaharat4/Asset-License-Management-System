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
      {/* Active Hardware (Cyan / Blue) */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#121a2e] p-5 shadow-sm hover:border-cyan-400/50 transition-colors">
        <div className="absolute inset-x-0 top-0 h-1 bg-cyan-500" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-200/90">
            Active Hardware
          </span>
          <div className="rounded-xl bg-cyan-500/15 border border-cyan-400/30 p-2 text-cyan-300">
            <HardDrive className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-white">
            {kpis.totalActiveHardware}
          </span>
          <span className="text-xs font-medium text-cyan-200/80">units</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Maintenance: {kpis.hardwareInMaintain}
          </span>
        </div>
      </div>

      {/* License Utilization (Violet / Fuchsia) */}
      <div className="relative overflow-hidden rounded-2xl border border-violet-500/30 bg-[#121a2e] p-5 shadow-sm hover:border-violet-400/50 transition-colors">
        <div className="absolute inset-x-0 top-0 h-1 bg-violet-500" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-violet-200/90">
            License Utilization
          </span>
          <div className="rounded-xl bg-violet-500/15 border border-violet-400/30 p-2 text-violet-300">
            <KeyRound className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-white">
            {kpis.licenseUtilizationPct}%
          </span>
          <span className="text-xs text-violet-200/80">
            ({kpis.assignedLicenseSeats}/{kpis.totalLicenseSeats} seats)
          </span>
        </div>
        <div className="mt-3 space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full bg-violet-500 transition-all duration-300"
              style={{ width: `${utilizationClamped}%` }}
            />
          </div>
        </div>
      </div>

      {/* Expiring in 30 Days (Amber / Orange) */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-[#121a2e] p-5 shadow-sm hover:border-amber-400/50 transition-colors">
        <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-200/90">
            Expiring in 30 Days
          </span>
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 p-2 text-amber-300">
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-amber-300">
            {kpis.expiringWithin30Days}
          </span>
          <span className="text-xs font-medium text-amber-200/80">items</span>
        </div>
        <div className="mt-3 text-xs text-slate-200">
          Hardware warranties &amp; software renewals
        </div>
      </div>

      {/* Unused Expiring Seats (Rose / Pink) */}
      <div className="relative overflow-hidden rounded-2xl border border-rose-500/35 bg-[#1d1322] p-5 shadow-sm hover:border-rose-400/55 transition-colors">
        <div className="absolute inset-x-0 top-0 h-1 bg-rose-500" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-rose-200">
            Unused Expiring Seats
          </span>
          <div className="rounded-xl bg-rose-500/20 border border-rose-400/35 p-2 text-rose-200">
            <TrendingDown className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-rose-200">
            {kpis.unusedSeatsExpiringSoon}
          </span>
          <span className="text-xs font-medium text-rose-200/80">seats</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-full border border-rose-400/35 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-100">
            Est. waste {formatTHB(kpis.estimatedUnusedValue)}
          </span>
          <span className="text-[11px] text-rose-200/80">
            ({kpis.sunkCostLicenseCount} contracts)
          </span>
        </div>
      </div>
    </div>
  );
}
