"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  QrCode,
  Printer,
  Wrench,
  ExternalLink,
  RotateCcw,
  X,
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
import { TablePagination, usePagination } from "@/components/ui/TablePagination";
import { HardwareFormModal } from "@/components/hardware/HardwareFormModal";
import { MaintenanceLogModal } from "@/components/hardware/MaintenanceLogModal";
import { QrStickerModal } from "@/components/hardware/QrStickerModal";
import { BatchQrPrintModal } from "@/components/hardware/BatchQrPrintModal";

interface HardwareSummaryCounts {
  totalActive: number;
  inUse: number;
  inStock: number;
  maintenance: number;
  warrantyRisk: number;
}

export default function HardwareListPage() {
  const [assets, setAssets] = useState<HardwareAssetRecord[]>([]);
  const [summary, setSummary] = useState<HardwareSummaryCounts>({
    totalActive: 0,
    inUse: 0,
    inStock: 0,
    maintenance: 0,
    warrantyRisk: 0,
  });
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("");
  const [warrantyStatus, setWarrantyStatus] = useState("");
  const [department, setDepartment] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [maintAsset, setMaintAsset] = useState<HardwareAssetRecord | null>(null);
  const [qrAsset, setQrAsset] = useState<HardwareAssetRecord | null>(null);
  const [batchPrintOpen, setBatchPrintOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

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

      const res = await fetch(`/api/hardware?${sp.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load hardware");
      setAssets(data.assets || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [q, categoryId, status, warrantyStatus, department]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const departments = Array.from(
    new Set(users.map((u) => u.department).filter(Boolean))
  );

  const hwPagination = usePagination(assets, 10);
  const allPageSelected =
    hwPagination.paginatedItems.length > 0 &&
    hwPagination.paginatedItems.every((a) => selectedIds.includes(a.id));

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    const pageIds = hwPagination.paginatedItems.map((a) => a.id);
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }

  function resetAllFilters() {
    setQ("");
    setCategoryId("");
    setStatus("");
    setWarrantyStatus("");
    setDepartment("");
  }

  const hasActiveFilters =
    q.trim() !== "" ||
    categoryId !== "" ||
    status !== "" ||
    warrantyStatus !== "" ||
    department !== "";

  const selectedAssets = assets.filter((a) => selectedIds.includes(a.id));

  let activeStripKey: string | null = null;
  if (status === "IN_USE" && warrantyStatus === "") activeStripKey = "IN_USE";
  else if (status === "IN_STOCK" && warrantyStatus === "")
    activeStripKey = "IN_STOCK";
  else if (status === "MAINTENANCE" && warrantyStatus === "")
    activeStripKey = "MAINTENANCE";
  else if (warrantyStatus === "risk" && status === "")
    activeStripKey = "WARRANTY_RISK";
  else if (status === "" && warrantyStatus === "")
    activeStripKey = "TOTAL_ACTIVE";

  const statusStripCells = [
    {
      key: "TOTAL_ACTIVE",
      label: "Total Active",
      count: summary.totalActive,
      dot: "bg-indigo-400",
      activeBorder: "border-indigo-500/80",
      topBar: "bg-indigo-500",
      numClass: "text-slate-100",
      onClick: () => {
        setStatus("");
        setWarrantyStatus("");
      },
    },
    {
      key: "IN_USE",
      label: "In Use",
      count: summary.inUse,
      dot: "bg-[#38BDF8]",
      activeBorder: "border-[#38BDF8]/80",
      topBar: "bg-[#38BDF8]",
      numClass: "text-[#38BDF8]",
      onClick: () => {
        const togglingOff = status === "IN_USE" && warrantyStatus === "";
        setWarrantyStatus("");
        setStatus(togglingOff ? "" : "IN_USE");
      },
    },
    {
      key: "IN_STOCK",
      label: "In Stock",
      count: summary.inStock,
      dot: "bg-[#10B981]",
      activeBorder: "border-[#10B981]/80",
      topBar: "bg-[#10B981]",
      numClass: "text-[#10B981]",
      onClick: () => {
        const togglingOff = status === "IN_STOCK" && warrantyStatus === "";
        setWarrantyStatus("");
        setStatus(togglingOff ? "" : "IN_STOCK");
      },
    },
    {
      key: "MAINTENANCE",
      label: "Maintenance",
      count: summary.maintenance,
      dot: "bg-[#F59E0B]",
      activeBorder: "border-[#F59E0B]/80",
      topBar: "bg-[#F59E0B]",
      numClass: "text-[#F59E0B]",
      onClick: () => {
        const togglingOff = status === "MAINTENANCE" && warrantyStatus === "";
        setWarrantyStatus("");
        setStatus(togglingOff ? "" : "MAINTENANCE");
      },
    },
    {
      key: "WARRANTY_RISK",
      label: "Warranty ≤30d / Expired",
      count: summary.warrantyRisk,
      dot: "bg-[#F43F5E]",
      activeBorder: "border-[#F43F5E]/80",
      topBar: "bg-[#F43F5E]",
      numClass: "text-[#F43F5E]",
      onClick: () => {
        const togglingOff = warrantyStatus === "risk" && status === "";
        setStatus("");
        setWarrantyStatus(togglingOff ? "" : "risk");
      },
    },
  ];

  return (
    <div className="space-y-4 pb-24">
      {/* 1. CLEAN HEADER: Title/Subtitle left, SINGLE primary CTA right */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Hardware &amp; QR Code
            </h1>
            <span className="rounded-md border border-[#1E293B] bg-[#111827] px-2 py-0.5 text-[11px] font-medium text-slate-300">
              ITAM
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-200">
            Inventory, repairs, and printable QR stickers
          </p>
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="btn-primary px-4 py-2.5"
          >
            <Plus className="h-4 w-4" />
            Add Hardware
          </button>
        </div>
      </header>

      {/* 2. COMPACT STATUS STRIP: 5 clickable flat bordered KPI cells */}
      <section aria-label="Hardware status summary">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {statusStripCells.map((cell) => {
            const isActive = activeStripKey === cell.key;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={cell.onClick}
                className={`group relative overflow-hidden rounded-lg border ${
                  isActive
                    ? `${cell.activeBorder} bg-[#161F33]`
                    : "border-[#1E293B] bg-[#111827] hover:border-[#334155] hover:bg-[#131C2E]"
                } px-3.5 py-3 text-left transition-colors focus:outline-none`}
              >
                <span
                  className={`absolute inset-x-0 top-0 h-[2px] ${
                    isActive ? cell.topBar : "bg-transparent"
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-xs font-medium ${
                      isActive
                        ? "text-slate-100"
                        : "text-slate-300 group-hover:text-slate-100"
                    }`}
                  >
                    {cell.label}
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${cell.dot}`} />
                </div>
                <div
                  className={`mt-1.5 text-xl font-semibold leading-none ${cell.numClass}`}
                >
                  {cell.count}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. FILTER CARD: 12-column responsive grid with labels + reset/total footer */}
      <section
        aria-label="Filter hardware inventory"
        className="rounded-lg border border-[#1E293B] bg-[#111827]"
      >
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor="hwSearchInput"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                id="hwSearchInput"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tag, device, S/N, holder, specs..."
                className="w-full rounded-md border border-[#1E293B] bg-[#0B101B] py-2 pl-9 pr-9 text-sm text-slate-100 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:outline-none"
              />
              <kbd
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#1E293B] bg-[#111827] px-1.5 py-0.5 text-[11px] text-slate-400"
                title="Press / to search"
              >
                /
              </kbd>
            </div>
          </div>

          {/* Category Select */}
          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterCategory"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Category
            </label>
            <select
              id="hwFilterCategory"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-md border border-[#1E293B] bg-[#0B101B] px-3 py-2 text-sm text-slate-100 transition-colors focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Select */}
          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterStatus"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Status
            </label>
            <select
              id="hwFilterStatus"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-md border border-[#1E293B] bg-[#0B101B] px-3 py-2 text-sm text-slate-100 transition-colors focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="IN_STOCK">In Stock (พร้อมใช้)</option>
              <option value="IN_USE">In Use (ใช้งานอยู่)</option>
              <option value="MAINTENANCE">Maintenance (ส่งซ่อม)</option>
              <option value="RETIRED">Retired (ปลดระวาง)</option>
            </select>
          </div>

          {/* Warranty Select */}
          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterWarranty"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Warranty
            </label>
            <select
              id="hwFilterWarranty"
              value={warrantyStatus}
              onChange={(e) => setWarrantyStatus(e.target.value)}
              className="w-full rounded-md border border-[#1E293B] bg-[#0B101B] px-3 py-2 text-sm text-slate-100 transition-colors focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Warranties</option>
              <option value="expiring_30">Expiring in 30d</option>
              <option value="expired">Expired</option>
              <option value="risk">≤30d / Expired</option>
              <option value="valid">Valid (&gt;30d)</option>
            </select>
          </div>

          {/* Department Select */}
          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterDepartment"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Department
            </label>
            <select
              id="hwFilterDepartment"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-md border border-[#1E293B] bg-[#0B101B] px-3 py-2 text-sm text-slate-100 transition-colors focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Footer Row */}
        <div className="flex items-center justify-between gap-3 border-t border-[#1E293B] px-4 py-2.5">
          <div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] bg-[#161F33] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
          <span className="text-xs text-slate-300">
            Total{" "}
            <strong className="font-semibold text-white">
              {assets.length}
            </strong>{" "}
            items
          </span>
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg border border-[#1E293B] bg-[#111827] p-10 text-center text-sm text-slate-200">
          Loading...
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          title="No hardware found"
          description="Adjust search filters or click Add Hardware to register a new asset."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#1E293B] bg-[#111827]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0D1322] border-b border-[#1E293B] text-xs font-medium text-slate-200">
                <tr>
                  <th className="px-3 py-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all on current page"
                      className="h-4 w-4 cursor-pointer rounded border-[#334155] bg-[#0B101B] accent-indigo-500"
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
              <tbody className="divide-y divide-[#1E293B]">
                {hwPagination.paginatedItems.map((a) => {
                  const days = a.days_until_warranty_expiry;
                  const isSelected = selectedIds.includes(a.id);
                  return (
                    <tr
                      key={a.id}
                      className={`transition-colors ${
                        a.is_deleted
                          ? "bg-rose-950/15 opacity-70"
                          : isSelected
                            ? "bg-indigo-500/[0.08]"
                            : "hover:bg-[#141D2F]"
                      }`}
                    >
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(a.id)}
                          aria-label={`Select ${a.asset_tag}`}
                          className="h-4 w-4 cursor-pointer rounded border-[#334155] bg-[#0B101B] accent-indigo-500"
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
                        <div className="text-[11px] font-mono text-slate-300">
                          S/N: {a.serial_number}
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
                                className="rounded border border-[#1E293B] bg-[#0D1322] px-1.5 py-0.5 text-[10px] text-slate-200"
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
                            <span className="text-slate-400 italic">
                              Unassigned
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                          {a.holder_department && (
                            <span className="rounded border border-[#1E293B] bg-[#0D1322] px-1.5 py-0.5 text-[10px] text-slate-200">
                              {a.holder_department}
                            </span>
                          )}
                          <span className="truncate max-w-[180px]">
                            {a.location}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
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
                            className="rounded-md border border-[#1E293B] bg-[#0D1322] p-1.5 text-slate-200 hover:bg-slate-800 hover:text-white"
                            title="View Details"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setQrAsset(a)}
                            className="rounded-md border border-[#1E293B] bg-[#0D1322] p-1.5 text-slate-200 hover:border-indigo-500/60 hover:bg-indigo-500/15 hover:text-indigo-200"
                            title="QR Code"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                          {!a.is_deleted && (
                            <button
                              type="button"
                              onClick={() => setMaintAsset(a)}
                              className="rounded-md border border-[#1E293B] bg-[#0D1322] p-1.5 text-slate-200 hover:border-amber-500/60 hover:bg-amber-500/15 hover:text-amber-200"
                              title="Status / Repair"
                            >
                              <Wrench className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={hwPagination.page}
            pageSize={hwPagination.pageSize}
            totalItems={hwPagination.totalItems}
            totalPages={hwPagination.totalPages}
            onPageChange={hwPagination.setPage}
            onPageSizeChange={hwPagination.setPageSize}
          />
        </div>
      )}

      {/* 5. FLOATING BULK ACTION BAR (Bottom-Center) */}
      <div
        role="region"
        aria-label="Bulk actions"
        aria-hidden={selectedAssets.length === 0}
        className={`no-print fixed bottom-6 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-fit -translate-x-1/2 items-center gap-3 rounded-lg border border-[#334155] bg-[#161F33] px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.65)] transition-all duration-200 ${
          selectedAssets.length > 0
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2 text-xs font-semibold text-indigo-200">
            {selectedAssets.length}
          </span>
          <span className="text-sm font-medium text-slate-100">
            เลือกแล้ว{" "}
            <span className="text-indigo-300">{selectedAssets.length}</span>{" "}
            รายการ
          </span>
        </div>

        <div className="h-5 w-px bg-[#334155]" />

        <button
          type="button"
          onClick={() => setBatchPrintOpen(true)}
          className="btn-primary whitespace-nowrap px-3.5 py-1.5 text-sm"
        >
          <Printer className="h-4 w-4" />
          Print QR A4
        </button>

        <button
          type="button"
          onClick={() => setSelectedIds([])}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#334155] bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
          ล้างการเลือก
        </button>
      </div>

      <HardwareFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadAssets}
        asset={null}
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
