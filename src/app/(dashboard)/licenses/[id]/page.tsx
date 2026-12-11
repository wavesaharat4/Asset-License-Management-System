"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, UserPlus, RotateCcw, Lock } from "lucide-react";
import type {
  HardwareAssetRecord,
  LicenseAssignmentRecord,
  SoftwareLicenseRecord,
  UserRecord,
} from "@/types/itam";
import { formatThaiDate, formatThaiDateTime, formatTHB } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";
import { CheckoutModal } from "@/components/licenses/CheckoutModal";
import { CheckinModal } from "@/components/licenses/CheckinModal";
import { OffboardingReminderModal } from "@/components/licenses/OffboardingReminderModal";

export default function LicenseDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [license, setLicense] = useState<SoftwareLicenseRecord | null>(null);
  const [assignments, setAssignments] = useState<LicenseAssignmentRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [hardwareList, setHardwareList] = useState<HardwareAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkinTarget, setCheckinTarget] =
    useState<LicenseAssignmentRecord | null>(null);
  const [reminderLicense, setReminderLicense] =
    useState<SoftwareLicenseRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [licRes, uRes, hRes] = await Promise.all([
        fetch(`/api/licenses/${id}`),
        fetch("/api/users"),
        fetch("/api/hardware"),
      ]);
      const licData = await licRes.json();
      if (!licRes.ok) throw new Error(licData.error || "License not found");
      setLicense(licData.license);
      setAssignments(licData.assignments || []);
      if (uRes.ok) setUsers((await uRes.json()).users || []);
      if (hRes.ok) setHardwareList((await hRes.json()).assets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const assignmentsPagination = usePagination(assignments, 10);

  if (loading) {
    return (
      <div className="surface-card p-8 text-center text-sm text-slate-600">
        Loading...
      </div>
    );
  }

  if (error || !license) {
    return (
      <div className="surface-card p-6 text-center text-sm text-rose-700 border-rose-200/90 bg-rose-50/85">
        {error || "License not found"}
      </div>
    );
  }

  const available = license.total_seats - license.assigned_seats;
  const isOem = license.license_type === "OEM";

  return (
    <div className="space-y-5">
      <Link
        href="/licenses"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Licenses
      </Link>

      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="sky">{license.license_type}</Badge>
              <Badge variant={license.status === "ACTIVE" ? "emerald" : "rose"}>
                {license.status}
              </Badge>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mt-2">
              {license.license_name}
            </h1>
            <p className="text-xs text-slate-600">
              {license.vendor} · {license.category_name}
            </p>
          </div>

          <button
            type="button"
            disabled={license.status !== "ACTIVE" || available <= 0}
            onClick={() => setCheckoutOpen(true)}
            className="btn-primary"
          >
            <UserPlus className="h-4 w-4" />
            Check-out
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/60">
          <div className="surface-subtle p-3">
            <div className="text-[11px] font-medium text-slate-600">
              Total Seats
            </div>
            <div className="text-lg font-semibold text-slate-900 tabular-nums">
              {license.total_seats}
            </div>
          </div>
          <div className="surface-subtle p-3">
            <div className="text-[11px] font-medium text-slate-600">
              Assigned
            </div>
            <div className="text-lg font-semibold text-sky-700 tabular-nums">
              {license.assigned_seats}
            </div>
          </div>
          <div className="surface-subtle p-3">
            <div className="text-[11px] font-medium text-slate-600">
              Available
            </div>
            <div className="text-lg font-semibold text-emerald-700 tabular-nums">
              {available}
            </div>
          </div>
          <div className="surface-subtle p-3">
            <div className="text-[11px] font-medium text-slate-600">
              Expiry / Cost
            </div>
            <div className="text-xs font-semibold text-slate-900 mt-1 tabular-nums">
              {formatThaiDate(license.expiry_date)}
            </div>
            <div className="text-[11px] text-slate-600 tabular-nums">
              {formatTHB(license.purchase_cost)}
            </div>
          </div>
        </div>

        {isOem && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 backdrop-blur-sm px-3.5 py-2.5 text-xs text-amber-900">
            <Lock className="h-4 w-4 shrink-0 text-amber-600" />
            OEM Lock: Permanently bound to hardware; cannot be checked in or transferred to another device.
          </div>
        )}
      </div>

      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/60 bg-white/40">
          <h2 className="text-sm font-semibold text-slate-900">
            Assignments &amp; History ({assignments.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/50 border-b border-slate-200/60 text-xs font-semibold text-slate-700">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Hardware</th>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">Assigned / Returned</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {assignments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-slate-600"
                  >
                    No assignments yet
                  </td>
                </tr>
              ) : (
                assignmentsPagination.paginatedItems.map((a) => (
                  <tr
                    key={a.id}
                    className="hover:bg-white/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {a.user_name || "-"}
                      </div>
                      <div className="text-xs text-slate-600">
                        {a.user_department || ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {a.hardware_id ? (
                        <Link
                          href={`/hardware/${a.hardware_id}`}
                          className="font-mono text-xs text-sky-700 hover:text-sky-900 hover:underline"
                        >
                          {a.hardware_asset_tag} · {a.hardware_name}
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {a.assigned_seat_key || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      <div>Out: {formatThaiDateTime(a.assigned_at)}</div>
                      {a.returned_at && (
                        <div className="text-rose-700">
                          In: {formatThaiDateTime(a.returned_at)}
                        </div>
                      )}
                      {a.seat_expiry_date && (
                        <div className="text-amber-700">
                          Exp: {formatThaiDate(a.seat_expiry_date)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={a.is_active ? "emerald" : "slate"}>
                        {a.is_active ? "Active" : "Returned"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {a.is_active && !isOem && (
                        <button
                          type="button"
                          onClick={() => setCheckinTarget(a)}
                          className="btn-danger px-3 py-1.5 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Check-in
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={assignmentsPagination.page}
          pageSize={assignmentsPagination.pageSize}
          totalItems={assignmentsPagination.totalItems}
          totalPages={assignmentsPagination.totalPages}
          onPageChange={assignmentsPagination.setPage}
          onPageSizeChange={assignmentsPagination.setPageSize}
        />
      </div>

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={loadData}
        license={license}
        users={users}
        hardwareList={hardwareList}
      />

      <CheckinModal
        open={Boolean(checkinTarget)}
        onClose={() => setCheckinTarget(null)}
        onCheckedIn={(updatedLic) => {
          loadData();
          setReminderLicense(updatedLic);
        }}
        license={license}
        assignment={checkinTarget}
      />

      <OffboardingReminderModal
        open={Boolean(reminderLicense)}
        onClose={() => setReminderLicense(null)}
        license={reminderLicense}
      />
    </div>
  );
}
