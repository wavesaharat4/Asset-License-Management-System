"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, UserPlus, ExternalLink, Pencil, Ban } from "lucide-react";
import type {
  CategoryRecord,
  HardwareAssetRecord,
  SoftwareLicenseRecord,
  UserRecord,
} from "@/types/itam";
import { formatThaiDate, formatTHB, LICENSE_TYPE_LABELS } from "@/lib/utils";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LicenseFormModal } from "@/components/licenses/LicenseFormModal";
import { CheckoutModal } from "@/components/licenses/CheckoutModal";

export default function LicensesPage() {
  const [licenses, setLicenses] = useState<SoftwareLicenseRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [hardwareList, setHardwareList] = useState<HardwareAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [licenseType, setLicenseType] = useState("");
  const [status, setStatus] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingLicense, setEditingLicense] =
    useState<SoftwareLicenseRecord | null>(null);
  const [checkoutLicense, setCheckoutLicense] =
    useState<SoftwareLicenseRecord | null>(null);

  const loadMeta = useCallback(async () => {
    const [cRes, uRes, hRes] = await Promise.all([
      fetch("/api/categories?type=SOFTWARE"),
      fetch("/api/users"),
      fetch("/api/hardware"),
    ]);
    if (cRes.ok) setCategories((await cRes.json()).categories || []);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (hRes.ok) setHardwareList((await hRes.json()).assets || []);
  }, []);

  const loadLicenses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (licenseType) sp.set("licenseType", licenseType);
      if (status) sp.set("status", status);

      const res = await fetch(`/api/licenses?${sp.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load licenses");
      setLicenses(data.licenses || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [q, licenseType, status]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadLicenses();
  }, [loadLicenses]);

  async function handleRevoke(lic: SoftwareLicenseRecord) {
    const confirmed = await confirmAction({
      title: "ยืนยันการเพิกถอนไลเซนส์?",
      text: `ต้องการเพิกถอน "${lic.license_name}" ใช่หรือไม่`,
      confirmText: "เพิกถอนสิทธิ์",
      variant: "danger",
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/licenses/${lic.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "ไม่สามารถเพิกถอนไลเซนส์ได้");
      await loadLicenses();
      await showSuccess("เพิกถอนไลเซนส์สำเร็จ");
    } catch (err) {
      await showError(
        "เพิกถอนไลเซนส์ไม่สำเร็จ",
        err instanceof Error ? err.message : "เกิดข้อผิดพลาด"
      );
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Software Licenses
          </h1>
          <p className="text-sm text-slate-200 mt-0.5">
            Seat quotas, check-out / check-in, and renewals
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingLicense(null);
            setFormOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          Add License
        </button>
      </div>

      {/* Filters */}
      <div className="surface-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6">
          <label
            htmlFor="licSearchInput"
            className="mb-1.5 block text-xs font-medium text-slate-200"
          >
            Search
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="licSearchInput"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search license, vendor, key..."
              className="input-dark pl-9"
            />
          </div>
        </div>
        <div className="md:col-span-3">
          <label
            htmlFor="licFilterType"
            className="mb-1.5 block text-xs font-medium text-slate-200"
          >
            License Type
          </label>
          <select
            id="licFilterType"
            value={licenseType}
            onChange={(e) => setLicenseType(e.target.value)}
            className="input-dark"
          >
            <option value="">All Types</option>
            <option value="SUBSCRIPTION">SUBSCRIPTION</option>
            <option value="PERPETUAL">PERPETUAL</option>
            <option value="OEM">OEM</option>
            <option value="OPEN_SOURCE">OPEN_SOURCE</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <label
            htmlFor="licFilterStatus"
            className="mb-1.5 block text-xs font-medium text-slate-200"
          >
            Status
          </label>
          <select
            id="licFilterStatus"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-dark"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="REVOKED">REVOKED</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-10 text-center text-sm text-slate-200">
          Loading...
        </div>
      ) : licenses.length === 0 ? (
        <EmptyState
          title="No licenses found"
          description="Add a software license to manage seats and expiry dates."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {licenses.map((lic) => {
            const available = lic.total_seats - lic.assigned_seats;
            const pct =
              lic.total_seats > 0
                ? Math.round((lic.assigned_seats / lic.total_seats) * 100)
                : 0;
            const days = lic.days_until_expiry;

            return (
              <div
                key={lic.id}
                className="surface-card p-5 flex flex-col justify-between gap-4 hover:border-slate-600 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            lic.license_type === "OEM"
                              ? "amber"
                              : lic.license_type === "OPEN_SOURCE"
                                ? "emerald"
                                : lic.license_type === "PERPETUAL"
                                  ? "indigo"
                                  : "sky"
                          }
                        >
                          {lic.license_type}
                        </Badge>
                        <Badge
                          variant={lic.status === "ACTIVE" ? "emerald" : "rose"}
                        >
                          {lic.status}
                        </Badge>
                      </div>
                      <Link
                        href={`/licenses/${lic.id}`}
                        className="block text-base font-semibold text-white hover:text-indigo-200 mt-1.5"
                      >
                        {lic.license_name}
                      </Link>
                      <div className="text-xs text-slate-200">
                        {lic.vendor} · {lic.category_name} ·{" "}
                        {LICENSE_TYPE_LABELS[lic.license_type]}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-slate-100">
                        {formatTHB(lic.purchase_cost)}
                      </div>
                      <div className="text-[11px] text-slate-200 mt-0.5">
                        Exp {formatThaiDate(lic.expiry_date)}
                      </div>
                      {days !== null && days !== undefined && (
                        <div className="mt-1">
                          {days < 0 ? (
                            <Badge variant="rose">Expired</Badge>
                          ) : days <= 30 ? (
                            <Badge variant="amber">{days}d left</Badge>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Utilization */}
                  <div className="surface-subtle p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-100">
                        Used {pct}%
                      </span>
                      <span className="text-slate-200">
                        {lic.assigned_seats}/{lic.total_seats} · Available{" "}
                        <strong
                          className={
                            available === 0
                              ? "text-rose-300"
                              : "text-emerald-300"
                          }
                        >
                          {available}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 90
                            ? "bg-rose-500"
                            : pct >= 70
                              ? "bg-amber-500"
                              : "bg-violet-500"
                        }`}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/licenses/${lic.id}`}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Holders
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLicense(lic);
                        setFormOpen(true);
                      }}
                      className="rounded-lg border border-slate-700/80 p-1.5 text-slate-200 hover:bg-slate-800 hover:text-white"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {lic.status === "ACTIVE" && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(lic)}
                        className="rounded-lg border border-rose-500/35 p-1.5 text-rose-300 hover:bg-rose-500/15"
                        title="Revoke"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={lic.status !== "ACTIVE" || available <= 0}
                    onClick={() => setCheckoutLicense(lic)}
                    className="btn-primary px-3.5 py-1.5 text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Check-out
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <LicenseFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadLicenses}
        license={editingLicense}
        categories={categories}
      />

      <CheckoutModal
        open={Boolean(checkoutLicense)}
        onClose={() => setCheckoutLicense(null)}
        onSuccess={loadLicenses}
        license={checkoutLicense}
        users={users}
        hardwareList={hardwareList}
      />
    </div>
  );
}
