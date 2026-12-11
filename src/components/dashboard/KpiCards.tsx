"use client";

import { HardDrive, KeyRound, Clock, Armchair } from "lucide-react";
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
  const criticalCount = kpis.criticalExpiringCount ?? 0;
  const nearestDays = kpis.nearestExpiryDays;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Active Hardware */}
      <div className="rounded-2xl border border-sky-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-900/80">
              Active Hardware
            </span>
            <div className="rounded-xl bg-sky-100 border border-sky-200 p-2 text-sky-600">
              <HardDrive className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {kpis.totalActiveHardware}
            </span>
            <span className="text-xs font-medium text-slate-500">units</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
          Book Value (NBV):{" "}
          <strong className="font-semibold text-slate-800">
            {formatTHB(kpis.hardwareNetBookValue ?? 0)}
          </strong>
        </div>
      </div>

      {/* Office Assets */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-900/80">
              Office Assets
            </span>
            <div className="rounded-xl bg-emerald-100 border border-emerald-200 p-2 text-emerald-600">
              <Armchair className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {kpis.totalOfficeAssets ?? 0}
            </span>
            <span className="text-xs font-medium text-slate-500">items</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
          Book Value (NBV):{" "}
          <strong className="font-semibold text-slate-800">
            {formatTHB(kpis.officeNetBookValue ?? 0)}
          </strong>
        </div>
      </div>

      {/* Software Licenses */}
      <div className="rounded-2xl border border-blue-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-900/80">
              Software Licenses
            </span>
            <div className="rounded-xl bg-blue-100 border border-blue-200 p-2 text-blue-600">
              <KeyRound className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {kpis.licenseUtilizationPct}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              ({kpis.assignedLicenseSeats}/{kpis.totalLicenseSeats} seats)
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-100/80">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${utilizationClamped}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            <strong className="font-semibold text-slate-800">
              {kpis.activeLicenseContracts ?? 0}
            </strong>{" "}
            contracts ·{" "}
            <strong className="font-semibold text-slate-800">
              {formatTHB(kpis.totalLicenseCost ?? 0)}
            </strong>
          </div>
        </div>
      </div>

      {/* Expiring in 30 Days */}
      <div className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-900/80">
              Expiring in 30 Days
            </span>
            <div className="rounded-xl bg-amber-100 border border-amber-200 p-2 text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-amber-700 tabular-nums">
              {kpis.expiringWithin30Days}
            </span>
            <span className="text-xs font-medium text-slate-500">items</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 text-xs tabular-nums">
          {nearestDays === null || nearestDays === undefined ? (
            <span className="text-emerald-700 font-medium">
              No upcoming expirations
            </span>
          ) : criticalCount > 0 ? (
            <span className="text-rose-600 font-semibold">
              {criticalCount} critical (≤7d) · Nearest in {nearestDays}d
            </span>
          ) : (
            <span className="text-slate-500">
              Nearest expiry in{" "}
              <strong className="font-semibold text-slate-800">
                {nearestDays} days
              </strong>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
