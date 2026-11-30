"use client";

import { HardDrive, KeyRound, Clock, TrendingDown } from "lucide-react";
import type { DashboardSummary } from "@/types/itam";
import { formatTHB } from "@/lib/utils";

interface KpiCardsProps {
  kpis: DashboardSummary["kpis"];
}

export function KpiCards({ kpis }: KpiCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-200">
            Active Hardware
          </span>
          <div className="rounded-lg bg-blue-500/15 border border-blue-500/25 p-2 text-blue-300">
            <HardDrive className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 text-2xl font-semibold text-white">
          {kpis.totalActiveHardware}{" "}
          <span className="text-sm font-normal text-slate-200">units</span>
        </div>
        <div className="mt-1 text-xs text-slate-200">
          In maintenance:{" "}
          <strong className="text-amber-300">{kpis.hardwareInMaintain}</strong>
        </div>
      </div>

      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-200">
            License Utilization
          </span>
          <div className="rounded-lg bg-violet-500/15 border border-violet-500/25 p-2 text-violet-300">
            <KeyRound className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 text-2xl font-semibold text-white">
          {kpis.licenseUtilizationPct}%
        </div>
        <div className="mt-1 text-xs text-slate-200">
          Assigned{" "}
          <strong className="text-slate-100">
            {kpis.assignedLicenseSeats}
          </strong>{" "}
          / {kpis.totalLicenseSeats} seats
        </div>
      </div>

      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-200">
            Expiring in 30 Days
          </span>
          <div className="rounded-lg bg-amber-500/15 border border-amber-500/25 p-2 text-amber-300">
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 text-2xl font-semibold text-amber-300">
          {kpis.expiringWithin30Days}{" "}
          <span className="text-sm font-normal text-slate-200">items</span>
        </div>
        <div className="mt-1 text-xs text-slate-200">
          Hardware warranties &amp; licenses
        </div>
      </div>

      <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-rose-200">
            Unused Expiring Seats
          </span>
          <div className="rounded-lg bg-rose-500/20 border border-rose-500/30 p-2 text-rose-200">
            <TrendingDown className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 text-2xl font-semibold text-rose-200">
          {kpis.unusedSeatsExpiringSoon}{" "}
          <span className="text-sm font-normal text-rose-200/80">seats</span>
        </div>
        <div className="mt-1 text-xs text-rose-200/90">
          Est. waste {formatTHB(kpis.estimatedUnusedValue)} (
          {kpis.sunkCostLicenseCount} contracts)
        </div>
      </div>
    </div>
  );
}
