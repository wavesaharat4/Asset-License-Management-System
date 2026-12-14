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
  MapPin,
  User as UserIcon,
  ShieldCheck,
  Laptop,
  Armchair,
} from "lucide-react";
import type {
  CategoryRecord,
  HardwareAssetRecord,
  UserRecord,
} from "@/types/itam";
import { formatThaiDate } from "@/lib/utils";
import { getCached, setCached, useDebouncedValue } from "@/lib/client-cache";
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

interface AssetInventoryViewProps {
  assetType?: "HARDWARE" | "OFFICE_ASSET";
}

function resolveAssetImage(asset: HardwareAssetRecord): string | null {
  if (asset.image_url?.trim()) return asset.image_url.trim();
  const cat = (asset.category_name || "").toLowerCase();
  const name = (asset.name || "").toLowerCase();
  if (cat.includes("desk")) return "/api/hardware/image/office-desk.jpg";
  if (cat.includes("chair")) return "/api/hardware/image/office-chair.jpg";
  if (cat.includes("cabinet") || cat.includes("locker")) {
    return "/api/hardware/image/storage-cabinet.jpg";
  }
  if (name.includes("macbook") || name.includes("apple")) {
    return "/api/hardware/image/laptop-macbook.jpg";
  }
  if (cat.includes("laptop")) return "/api/hardware/image/laptop-thinkpad.jpg";
  if (cat.includes("server")) return "/api/hardware/image/server-rack.jpg";
  if (name.includes("switch") || name.includes("catalyst")) {
    return "/api/hardware/image/network-switch.jpg";
  }
  if (cat.includes("firewall") || cat.includes("network")) {
    return "/api/hardware/image/firewall-appliance.jpg";
  }
  return null;
}

export function AssetInventoryView({
  assetType = "HARDWARE",
}: AssetInventoryViewProps) {
  const isOffice = assetType === "OFFICE_ASSET";
  const defaultListKey = `/api/hardware?assetGroup=${assetType}`;
  const cachedInitial = getCached<{
    assets: HardwareAssetRecord[];
    summary: HardwareSummaryCounts;
  }>(defaultListKey);

  const [assets, setAssets] = useState<HardwareAssetRecord[]>(
    () => cachedInitial?.assets ?? []
  );
  const [summary, setSummary] = useState<HardwareSummaryCounts>(
    () =>
      cachedInitial?.summary ?? {
        totalActive: 0,
        inUse: 0,
        inStock: 0,
        maintenance: 0,
        warrantyRisk: 0,
      }
  );
  const [categories, setCategories] = useState<CategoryRecord[]>(
    () => getCached<CategoryRecord[]>(`/api/categories?type=${assetType}`) ?? []
  );
  const [users, setUsers] = useState<UserRecord[]>(
    () => getCached<UserRecord[]>("/api/users") ?? []
  );
  const [loading, setLoading] = useState(() => !cachedInitial);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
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
      fetch(`/api/categories?type=${assetType}`),
      fetch("/api/users"),
    ]);
    const cData = await cRes.json();
    const uData = await uRes.json();
    if (cRes.ok) {
      const cats = cData.categories || [];
      setCategories(cats);
      setCached(`/api/categories?type=${assetType}`, cats);
    }
    if (uRes.ok) {
      const list = uData.users || [];
      setUsers(list);
      setCached("/api/users", list);
    }
  }, [assetType]);

  const loadAssets = useCallback(async () => {
    const sp = new URLSearchParams();
    sp.set("assetGroup", assetType);
    if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
    if (categoryId) sp.set("categoryId", categoryId);
    if (status) sp.set("status", status);
    if (warrantyStatus) sp.set("warrantyStatus", warrantyStatus);
    if (department) sp.set("department", department);

    const url = `/api/hardware?${sp.toString()}`;
    const cached = getCached<{
      assets: HardwareAssetRecord[];
      summary: HardwareSummaryCounts;
    }>(url);
    if (cached) {
      setAssets(cached.assets);
      setSummary(cached.summary);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load assets");
      const nextAssets = data.assets || [];
      const nextSummary = data.summary || {
        totalActive: 0,
        inUse: 0,
        inStock: 0,
        maintenance: 0,
        warrantyRisk: 0,
      };
      setAssets(nextAssets);
      setSummary(nextSummary);
      setCached(url, { assets: nextAssets, summary: nextSummary });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [assetType, debouncedQ, categoryId, status, warrantyStatus, department]);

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

  const hwPagination = usePagination(assets, 12);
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
      dot: "bg-indigo-600",
      activeClass: "border-indigo-300 bg-indigo-50/75 ring-1 ring-indigo-500/15",
      numClass: "text-indigo-700",
      onClick: () => {
        setStatus("");
        setWarrantyStatus("");
      },
    },
    {
      key: "IN_USE",
      label: "In Use",
      count: summary.inUse,
      dot: "bg-sky-500",
      activeClass: "border-sky-300 bg-sky-50/70",
      numClass: "text-sky-700",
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
      dot: "bg-emerald-500",
      activeClass: "border-emerald-300 bg-emerald-50/70",
      numClass: "text-emerald-700",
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
      dot: "bg-amber-500",
      activeClass: "border-amber-300 bg-amber-50/70",
      numClass: "text-amber-700",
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
      dot: "bg-rose-500",
      activeClass: "border-rose-300 bg-rose-50/70",
      numClass: "text-rose-700",
      onClick: () => {
        const togglingOff = warrantyStatus === "risk" && status === "";
        setStatus("");
        setWarrantyStatus(togglingOff ? "" : "risk");
      },
    },
  ];

  return (
    <div className="page-shell pb-24">
      {/* Header */}
      <header className="page-header">
        <div>
          <h1 className="page-title">
            {isOffice ? "Office Assets & Furniture" : "Hardware & QR Code"}
          </h1>
          <p className="page-subtitle">
            {isOffice
              ? "Desks, storage cabinets, chairs, and office furniture with printable QR stickers"
              : "Hardware inventory, repairs, and printable QR stickers"}
          </p>
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="btn-primary px-4 py-2.5"
          >
            <Plus className="h-4 w-4" />
            {isOffice ? "Add Office Asset" : "Add Hardware"}
          </button>
        </div>
      </header>

      {/* Status Summary Strip */}
      <section aria-label="Asset status summary">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {statusStripCells.map((cell) => {
            const isActive = activeStripKey === cell.key;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={cell.onClick}
                className={`group rounded-2xl border ${
                  isActive
                    ? cell.activeClass
                    : "border-slate-200/85 bg-white hover:border-slate-300"
                } px-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/30`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-xs font-medium ${
                      isActive
                        ? "text-slate-900"
                        : "text-slate-600 group-hover:text-slate-900"
                    }`}
                  >
                    {cell.label}
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${cell.dot}`} />
                </div>
                <div
                  className={`mt-1.5 text-xl font-semibold leading-none tabular-nums ${cell.numClass}`}
                >
                  {cell.count}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter Bar */}
      <section
        aria-label="Filter asset inventory"
        className="rounded-2xl border border-slate-200/85 bg-white overflow-hidden"
      >
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor="hwSearchInput"
              className="mb-1.5 block text-xs font-medium text-slate-700"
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
                placeholder={
                  isOffice
                    ? "Tag, furniture, location, holder, specs..."
                    : "Tag, device, S/N, holder, specs..."
                }
                className="input-dark pl-9 pr-9"
              />
              <kbd
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-500"
                title="Press / to search"
              >
                /
              </kbd>
            </div>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterCategory"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="hwFilterCategory"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="input-dark"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterStatus"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Status
            </label>
            <select
              id="hwFilterStatus"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-dark"
            >
              <option value="">All Statuses</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="IN_USE">In Use</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="RETIRED">Retired</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterWarranty"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Warranty
            </label>
            <select
              id="hwFilterWarranty"
              value={warrantyStatus}
              onChange={(e) => setWarrantyStatus(e.target.value)}
              className="input-dark"
            >
              <option value="">All Warranties</option>
              <option value="expiring_30">Expiring in 30d</option>
              <option value="expired">Expired</option>
              <option value="risk">≤30d / Expired</option>
              <option value="valid">Valid (&gt;30d)</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="hwFilterDepartment"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Department
            </label>
            <select
              id="hwFilterDepartment"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="input-dark"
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

        {/* Toolbar Row: Select All, Reset, Count, and View Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
          <div className="flex items-center gap-3">
            {assets.length > 0 && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all on current page"
                  className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-slate-900"
                />
                <span>Select page</span>
              </label>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="btn-secondary px-2.5 py-1 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset filters</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-600">
            Total{" "}
            <strong className="font-semibold text-slate-900 tabular-nums">
              {assets.length}
            </strong>{" "}
            items
          </span>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white animate-pulse"
            >
              <div className="aspect-[4/3] w-full bg-slate-100" />
              <div className="space-y-3 p-4">
                <div className="h-3 w-24 rounded bg-slate-100" />
                <div className="h-4 w-3/4 rounded bg-slate-100" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          title={isOffice ? "No office assets found" : "No hardware found"}
          description={
            isOffice
              ? "Adjust search filters or click Add Office Asset to register a new item."
              : "Adjust search filters or click Add Hardware to register a new asset."
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {hwPagination.paginatedItems.map((a, idx) => {
              const days = a.days_until_warranty_expiry;
              const isSelected = selectedIds.includes(a.id);
              const imgSrc = resolveAssetImage(a);
              const specEntries = Object.entries(a.specifications || {}).slice(
                0,
                3
              );

              return (
                <article
                  key={a.id}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
                    a.is_deleted
                      ? "border-rose-200 bg-rose-50/35 opacity-80"
                      : isSelected
                        ? "border-indigo-600 ring-2 ring-indigo-500/20"
                        : "border-slate-200/85 hover:border-indigo-300/90 hover:shadow-[0_10px_28px_rgba(79,70,229,0.08)]"
                  }`}
                >
                  {/* Visual Media Stage */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-slate-100 bg-[#f6f8fa]">
                    <Link
                      href={`/hardware/${a.id}`}
                      className="block h-full w-full focus:outline-none"
                      aria-label={`Open details for ${a.name}`}
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={a.name}
                          fetchPriority={idx < 2 ? "high" : undefined}
                          loading={idx >= 4 ? "lazy" : undefined}
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-300">
                          {isOffice ? (
                            <Armchair className="h-12 w-12 stroke-[1.4]" />
                          ) : (
                            <Laptop className="h-12 w-12 stroke-[1.4]" />
                          )}
                        </div>
                      )}
                    </Link>

                    {/* Top-Left Selection Checkbox */}
                    <label
                      className={`absolute left-3 top-3 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-all ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-600 shadow-sm"
                          : "border-slate-200/90 bg-white/90 hover:border-indigo-300 hover:bg-white"
                      }`}
                      title={`Select ${a.asset_tag}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(a.id)}
                        aria-label={`Select ${a.asset_tag}`}
                        className="h-3.5 w-3.5 cursor-pointer rounded accent-indigo-600"
                      />
                    </label>

                    {/* Top-Right Status Pill */}
                    <div className="absolute right-3 top-3">
                      <StatusPill status={a.lifecycle_status} />
                    </div>

                    {/* Bottom-Left Category Tag */}
                    <div className="pointer-events-none absolute bottom-2.5 left-3 flex items-center gap-1.5">
                      <span className="rounded-md border border-slate-200/80 bg-white/90 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {a.category_name}
                      </span>
                      {a.is_deleted && <Badge variant="rose">Deleted</Badge>}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/hardware/${a.id}`}
                        className="font-mono text-xs font-semibold tracking-tight text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        {a.asset_tag}
                      </Link>
                      {a.serial_number && (
                        <span
                          className="truncate max-w-[140px] font-mono text-[11px] text-slate-400"
                          title={`S/N: ${a.serial_number}`}
                        >
                          {a.serial_number}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/hardware/${a.id}`}
                      className="mt-1 line-clamp-1 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-slate-900 hover:text-sky-800 transition-colors"
                      title={a.name}
                    >
                      {a.name}
                    </Link>

                    {/* Key Specs */}
                    {specEntries.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {specEntries.map(([k, v]) => (
                          <span
                            key={k}
                            className="max-w-full truncate rounded-md border border-slate-200/75 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600"
                            title={`${k}: ${v}`}
                          >
                            <span className="text-slate-400">{k}:</span> {v}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Holder, Location & Warranty */}
                    <div className="mt-auto pt-3.5">
                      <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5 text-slate-700">
                            <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate font-medium">
                              {a.holder_name || (
                                <span className="font-normal italic text-slate-400">
                                  Unassigned
                                </span>
                              )}
                            </span>
                          </div>
                          {a.holder_department && (
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              {a.holder_department}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-slate-500">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate" title={a.location}>
                            {a.location}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="tabular-nums">
                              {formatThaiDate(a.warranty_expiry_date)}
                            </span>
                          </div>
                          {days !== null && days !== undefined && (
                            <div className="shrink-0">
                              {days < 0 ? (
                                <Badge variant="rose">Expired</Badge>
                              ) : days <= 30 ? (
                                <Badge variant="amber">{days}d left</Badge>
                              ) : (
                                <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                                  {days}d left
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Minimal Footer Action Bar */}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-2.5">
                    <Link
                      href={`/hardware/${a.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 transition-colors"
                    >
                      <span>Details</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>

                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setQrAsset(a)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 transition-colors"
                        title="QR Code"
                        aria-label={`Show QR code for ${a.asset_tag}`}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </button>
                      {!a.is_deleted && (
                        <button
                          type="button"
                          onClick={() => setMaintAsset(a)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                          title="Maintenance"
                          aria-label={`Log maintenance for ${a.asset_tag}`}
                        >
                          <Wrench className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200/85 bg-white overflow-hidden">
            <TablePagination
              page={hwPagination.page}
              pageSize={hwPagination.pageSize}
              totalItems={hwPagination.totalItems}
              totalPages={hwPagination.totalPages}
              onPageChange={hwPagination.setPage}
              onPageSizeChange={hwPagination.setPageSize}
              pageSizeOptions={[4, 8, 12, 24, 48]}
            />
          </div>
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      <div
        role="region"
        aria-label="Bulk actions"
        aria-hidden={selectedAssets.length === 0}
        className={`no-print fixed bottom-6 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-fit -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-[0_14px_34px_rgba(15,23,42,0.12)] transition-all duration-200 ${
          selectedAssets.length > 0
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-indigo-600 px-2 text-xs font-semibold text-white tabular-nums">
            {selectedAssets.length}
          </span>
          <span className="text-sm font-medium text-slate-700">
            <span className="font-semibold text-slate-900 tabular-nums">
              {selectedAssets.length}
            </span>{" "}
            {selectedAssets.length === 1 ? "item" : "items"} selected
          </span>
        </div>

        <div className="h-5 w-px bg-slate-200" />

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
          className="btn-secondary whitespace-nowrap px-2.5 py-1.5 text-xs"
        >
          <X className="h-3.5 w-3.5" />
          Clear selection
        </button>
      </div>

      <HardwareFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadAssets}
        asset={null}
        categories={categories}
        users={users}
        assetType={assetType}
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
