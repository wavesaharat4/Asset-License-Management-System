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
import { getCached, setCached, useDebouncedValue } from "@/lib/client-cache";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LicenseFormModal } from "@/components/licenses/LicenseFormModal";
import { CheckoutModal } from "@/components/licenses/CheckoutModal";

export default function LicensesPage() {
  const cachedLicenses = getCached<SoftwareLicenseRecord[]>("/api/licenses?");
  const [licenses, setLicenses] = useState<SoftwareLicenseRecord[]>(
    () => cachedLicenses ?? []
  );
  const [categories, setCategories] = useState<CategoryRecord[]>(
    () => getCached<CategoryRecord[]>("/api/categories?type=SOFTWARE") ?? []
  );
  const [users, setUsers] = useState<UserRecord[]>(
    () => getCached<UserRecord[]>("/api/users") ?? []
  );
  const [hardwareList, setHardwareList] = useState<HardwareAssetRecord[]>(
    () => getCached<HardwareAssetRecord[]>("/api/hardware?list") ?? []
  );
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [loading, setLoading] = useState(() => !cachedLicenses);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
  const [licenseType, setLicenseType] = useState("");
  const [status, setStatus] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingLicense, setEditingLicense] =
    useState<SoftwareLicenseRecord | null>(null);
  const [checkoutLicense, setCheckoutLicense] =
    useState<SoftwareLicenseRecord | null>(null);

  const loadMeta = useCallback(async () => {
    if (metaLoaded) return;
    setMetaLoaded(true);
    const [cRes, uRes, hRes] = await Promise.all([
      fetch("/api/categories?type=SOFTWARE"),
      fetch("/api/users"),
      fetch("/api/hardware"),
    ]);
    if (cRes.ok) {
      const cats = (await cRes.json()).categories || [];
      setCategories(cats);
      setCached("/api/categories?type=SOFTWARE", cats);
    }
    if (uRes.ok) {
      const list = (await uRes.json()).users || [];
      setUsers(list);
      setCached("/api/users", list);
    }
    if (hRes.ok) {
      const hw = (await hRes.json()).assets || [];
      setHardwareList(hw);
      setCached("/api/hardware?list", hw);
    }
  }, [metaLoaded]);

  const loadLicenses = useCallback(async () => {
    const sp = new URLSearchParams();
    if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
    if (licenseType) sp.set("licenseType", licenseType);
    if (status) sp.set("status", status);

    const url = `/api/licenses?${sp.toString()}`;
    const cached = getCached<SoftwareLicenseRecord[]>(url);
    if (cached) {
      setLicenses(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load licenses");
      const list = data.licenses || [];
      setLicenses(list);
      setCached(url, list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, licenseType, status]);

  useEffect(() => {
    loadLicenses();
  }, [loadLicenses]);

  useEffect(() => {
    if (formOpen || checkoutLicense) {
      loadMeta();
    }
  }, [formOpen, checkoutLicense, loadMeta]);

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
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Software Licenses
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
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
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Search
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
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
            className="mb-1.5 block text-xs font-medium text-slate-600"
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
            className="mb-1.5 block text-xs font-medium text-slate-600"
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
        <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600">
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
                className="surface-card p-5 flex flex-col justify-between gap-4 hover:border-white hover:bg-white/75 transition-all"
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
                                  ? "slate"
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
                        className="block text-base font-semibold text-slate-900 hover:underline mt-1.5"
                      >
                        {lic.license_name}
                      </Link>
                      <div className="text-xs text-slate-600">
                        {lic.vendor} · {lic.category_name} ·{" "}
                        {LICENSE_TYPE_LABELS[lic.license_type]}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-slate-900 tabular-nums">
                        {formatTHB(lic.purchase_cost)}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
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
                      <span className="font-medium text-slate-700 tabular-nums">
                        Used {pct}%
                      </span>
                      <span className="text-slate-600 tabular-nums">
                        {lic.assigned_seats}/{lic.total_seats} · Available{" "}
                        <strong
                          className={
                            available === 0
                              ? "text-rose-700"
                              : "text-emerald-700"
                          }
                        >
                          {available}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 90
                            ? "bg-rose-500"
                            : pct >= 70
                              ? "bg-amber-500"
                              : "bg-sky-600"
                        }`}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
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
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300/90 bg-white/85 backdrop-blur-md text-slate-700 hover:border-slate-400 hover:bg-white hover:text-slate-900 shadow-sm transition-colors"
                      title="Edit"
                      aria-label={`Edit ${lic.license_name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {lic.status === "ACTIVE" && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(lic)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm text-rose-700 hover:bg-rose-100/90 transition-colors"
                        title="Revoke"
                        aria-label={`Revoke ${lic.license_name}`}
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
