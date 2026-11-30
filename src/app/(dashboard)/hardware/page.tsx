"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  QrCode,
  Printer,
  Wrench,
  Pencil,
  Trash2,
  ExternalLink,
  Archive,
} from "lucide-react";
import type {
  CategoryRecord,
  HardwareAssetRecord,
  UserRecord,
} from "@/types/itam";
import { formatThaiDate } from "@/lib/utils";
import { StatusPill } from "@/components/ui/StatusPill";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { HardwareFormModal } from "@/components/hardware/HardwareFormModal";
import { MaintenanceLogModal } from "@/components/hardware/MaintenanceLogModal";
import { QrStickerModal } from "@/components/hardware/QrStickerModal";
import { BatchQrPrintModal } from "@/components/hardware/BatchQrPrintModal";

export default function HardwareListPage() {
  const [assets, setAssets] = useState<HardwareAssetRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("");
  const [warrantyStatus, setWarrantyStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<HardwareAssetRecord | null>(
    null
  );
  const [maintAsset, setMaintAsset] = useState<HardwareAssetRecord | null>(null);
  const [qrAsset, setQrAsset] = useState<HardwareAssetRecord | null>(null);
  const [batchPrintOpen, setBatchPrintOpen] = useState(false);

  const loadMeta = useCallback(async () => {
    const [cRes, uRes] = await Promise.all([
      fetch("/api/categories?type=HARDWARE"),
      fetch("/api/users"),
    ]);
    const cData = await cRes.json();
    const uData = await uRes.json();
    if (cRes.ok) setCategories(cData.categories || []);
    if (uRes.ok) setUsers(uData.users || []);
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (categoryId) sp.set("categoryId", categoryId);
      if (status) sp.set("status", status);
      if (warrantyStatus) sp.set("warrantyStatus", warrantyStatus);
      if (department) sp.set("department", department);
      if (includeDeleted) sp.set("includeDeleted", "true");

      const res = await fetch(`/api/hardware?${sp.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load hardware");
      setAssets(data.assets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [q, categoryId, status, warrantyStatus, department, includeDeleted]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const departments = Array.from(
    new Set(users.map((u) => u.department).filter(Boolean))
  );

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    if (selectedIds.length === assets.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(assets.map((a) => a.id));
    }
  }

  async function handleSoftDelete(asset: HardwareAssetRecord) {
    if (
      !confirm(
        `Retire & Soft Delete ${asset.asset_tag} (${asset.name})?\n(สถานะจะเปลี่ยนเป็น RETIRED และเก็บประวัติไว้ในระบบ)`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/hardware/${asset.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to delete hardware");
      return;
    }
    setSelectedIds((prev) => prev.filter((x) => x !== asset.id));
    await loadAssets();
  }

  const selectedAssets = assets.filter((a) => selectedIds.includes(a.id));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Hardware &amp; QR Code
          </h1>
          <p className="text-sm text-slate-200 mt-0.5">
            Inventory, repairs, and printable QR stickers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selectedAssets.length === 0}
            onClick={() => setBatchPrintOpen(true)}
            className="btn-secondary"
          >
            <Printer className="h-4 w-4" />
            Print QR A4 ({selectedAssets.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAsset(null);
              setFormOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Hardware
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="surface-card p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tag, name, S/N, holder, specs..."
              className="input-dark pl-9"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="input-dark md:col-span-2"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-dark md:col-span-2"
          >
            <option value="">All Statuses</option>
            <option value="IN_STOCK">In Stock (พร้อมใช้)</option>
            <option value="IN_USE">In Use (ใช้งานอยู่)</option>
            <option value="MAINTENANCE">Maintenance (ส่งซ่อม)</option>
            <option value="RETIRED">Retired (ปลดระวาง)</option>
          </select>
          <select
            value={warrantyStatus}
            onChange={(e) => setWarrantyStatus(e.target.value)}
            className="input-dark md:col-span-2"
          >
            <option value="">All Warranties</option>
            <option value="expiring_30">Expiring in 30d</option>
            <option value="expired">Expired</option>
            <option value="valid">Valid (&gt;30d)</option>
          </select>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="input-dark md:col-span-2"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => setIncludeDeleted(e.target.checked)}
            />
            <Archive className="h-3.5 w-3.5 text-slate-300" />
            Include archived / soft-deleted (แสดงรายการที่ปลดระวางแล้ว)
          </label>
          <div className="text-xs text-slate-200">
            Total <strong className="text-white">{assets.length}</strong> items
          </div>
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
      ) : assets.length === 0 ? (
        <EmptyState
          title="No hardware found"
          description="Adjust search filters or click Add Hardware to register a new asset."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0d1322] border-b border-slate-800 text-xs font-medium text-slate-200">
                <tr>
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={
                        assets.length > 0 && selectedIds.length === assets.length
                      }
                      onChange={toggleSelectAll}
                      aria-label="Select all"
                    />
                  </th>
                  <th className="px-4 py-3">Asset Tag / Device</th>
                  <th className="px-4 py-3">Category &amp; Specs</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Holder / Location</th>
                  <th className="px-4 py-3">Warranty</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {assets.map((a) => {
                  const days = a.days_until_warranty_expiry;
                  return (
                    <tr
                      key={a.id}
                      className={`hover:bg-slate-800/35 transition-colors ${
                        a.is_deleted ? "bg-rose-950/15 opacity-70" : ""
                      }`}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(a.id)}
                          onChange={() => toggleSelect(a.id)}
                          aria-label={`Select ${a.asset_tag}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/hardware/${a.id}`}
                            className="font-mono text-xs font-semibold text-indigo-300 hover:text-indigo-200 hover:underline"
                          >
                            {a.asset_tag}
                          </Link>
                          {a.is_deleted && <Badge variant="rose">Deleted</Badge>}
                        </div>
                        <div className="font-medium text-white mt-0.5">
                          {a.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-200">
                          {a.serial_number}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-100">
                          {a.category_name}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1 max-w-[240px]">
                          {Object.entries(a.specifications || {})
                            .slice(0, 3)
                            .map(([k, v]) => (
                              <span
                                key={k}
                                className="rounded bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 text-[10px] text-slate-100"
                              >
                                {k}: {v}
                              </span>
                            ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={a.lifecycle_status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-white">
                          {a.holder_name || (
                            <span className="text-slate-300">In Stock</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-200">
                          {a.location}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-slate-100">
                          {formatThaiDate(a.warranty_expiry_date)}
                        </div>
                        {days !== null && days !== undefined && (
                          <div className="mt-0.5">
                            {days < 0 ? (
                              <Badge variant="rose">Expired</Badge>
                            ) : days <= 30 ? (
                              <Badge variant="amber">{days}d left</Badge>
                            ) : (
                              <span className="text-[11px] text-emerald-300">
                                {days}d left
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/hardware/${a.id}`}
                            className="rounded-lg border border-slate-700/80 p-1.5 text-slate-200 hover:bg-slate-800 hover:text-white"
                            title="View Details"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setQrAsset(a)}
                            className="rounded-lg border border-slate-700/80 p-1.5 text-slate-200 hover:bg-indigo-500/15 hover:text-indigo-200"
                            title="QR Code"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                          {!a.is_deleted && (
                            <>
                              <button
                                type="button"
                                onClick={() => setMaintAsset(a)}
                                className="rounded-lg border border-slate-700/80 p-1.5 text-slate-200 hover:bg-amber-500/15 hover:text-amber-200"
                                title="Status / Repair"
                              >
                                <Wrench className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAsset(a);
                                  setFormOpen(true);
                                }}
                                className="rounded-lg border border-slate-700/80 p-1.5 text-slate-200 hover:bg-slate-800 hover:text-white"
                                title="Edit"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSoftDelete(a)}
                                className="rounded-lg border border-rose-500/35 p-1.5 text-rose-300 hover:bg-rose-500/15"
                                title="Retire"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <HardwareFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadAssets}
        asset={editingAsset}
        categories={categories}
        users={users}
      />

      <MaintenanceLogModal
        open={Boolean(maintAsset)}
        onClose={() => setMaintAsset(null)}
        onSaved={loadAssets}
        asset={maintAsset}
        users={users}
      />

      <QrStickerModal
        open={Boolean(qrAsset)}
        onClose={() => setQrAsset(null)}
        asset={qrAsset}
      />

      <BatchQrPrintModal
        open={batchPrintOpen}
        onClose={() => setBatchPrintOpen(false)}
        assets={selectedAssets}
      />
    </div>
  );
}
