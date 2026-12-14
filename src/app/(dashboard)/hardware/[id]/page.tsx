"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Cpu,
  KeyRound,
  MapPin,
  QrCode,
  ShieldAlert,
  User,
  Wrench,
  Clock,
  Download,
  FileText,
  Pencil,
  Trash2,
  TrendingDown,
} from "lucide-react";
import type {
  AssetDocumentRecord,
  CategoryRecord,
  HardwareAssetRecord,
  HardwareLogRecord,
  LicenseAssignmentRecord,
  SessionUser,
  UserRecord,
} from "@/types/itam";
import { formatThaiDate, formatThaiDateTime, formatTHB } from "@/lib/utils";
import { calculateDepreciation } from "@/lib/depreciation";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { StatusPill } from "@/components/ui/StatusPill";
import { Badge } from "@/components/ui/Badge";
import { HardwareFormModal } from "@/components/hardware/HardwareFormModal";
import { MaintenanceLogModal } from "@/components/hardware/MaintenanceLogModal";
import { QrStickerModal } from "@/components/hardware/QrStickerModal";

export default function HardwareDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [asset, setAsset] = useState<HardwareAssetRecord | null>(null);
  const [logs, setLogs] = useState<HardwareLogRecord[]>([]);
  const [boundLicenses, setBoundLicenses] = useState<LicenseAssignmentRecord[]>(
    []
  );
  const [documents, setDocuments] = useState<AssetDocumentRecord[]>([]);
  const [me, setMe] = useState<SessionUser | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [maintOpen, setMaintOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, hwRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/hardware/${id}`),
      ]);
      const meData = await meRes.json();
      const hwData = await hwRes.json();
      if (!hwRes.ok) {
        throw new Error(hwData.error || "Hardware asset not found");
      }
      const currentUser: SessionUser | null = meRes.ok ? meData.user : null;
      setMe(currentUser);
      setAsset(hwData.asset);
      setLogs(hwData.logs || []);
      setBoundLicenses(hwData.boundLicenses || []);
      setDocuments(hwData.documents || []);

      if (currentUser?.role === "ADMIN") {
        const catType =
          hwData.asset?.category_type === "OFFICE_ASSET"
            ? "OFFICE_ASSET"
            : "HARDWARE";
        const [uRes, cRes] = await Promise.all([
          fetch("/api/users"),
          fetch(`/api/categories?type=${catType}`),
        ]);
        if (uRes.ok) {
          const uData = await uRes.json();
          setUsers(uData.users || []);
        }
        if (cRes.ok) {
          const cData = await cRes.json();
          setCategories(cData.categories || []);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleSoftDelete() {
    if (!asset) return;
    const confirmed = await confirmAction({
      title: "Delete this asset?",
      text: `${asset.asset_tag} (${asset.name}) will be removed from active inventory (soft-deleted) while preserving its audit history.`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/hardware/${asset.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete asset");
      }
      await loadDetail();
      await showSuccess("Asset deleted successfully");
    } catch (err) {
      await showError(
        "Failed to delete asset",
        err instanceof Error ? err.message : "Something went wrong"
      );
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center text-sm text-slate-500">
        Loading...
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="max-w-lg mx-auto surface-card p-6 text-center space-y-3 border-rose-200/80">
        <ShieldAlert className="h-8 w-8 text-rose-500 mx-auto" />
        <h2 className="text-base font-semibold text-slate-800">
          {error || "Asset not found"}
        </h2>
        <button
          type="button"
          onClick={() => router.back()}
          className="btn-primary text-xs"
        >
          Back
        </button>
      </div>
    );
  }

  const isAdmin = me?.role === "ADMIN";
  const isOfficeAsset = asset.category_type === "OFFICE_ASSET";
  const daysLeft = asset.days_until_warranty_expiry;
  const specEntries = Object.entries(asset.specifications || {});
  const dep = calculateDepreciation({
    purchaseCost: asset.purchase_cost,
    purchaseDate: asset.purchase_date,
    usefulLifeYears: asset.useful_life_years ?? (isOfficeAsset ? 5 : 3),
    salvageValue: asset.salvage_value ?? 1,
  });

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={
            isAdmin
              ? isOfficeAsset
                ? "/office-assets"
                : "/hardware"
              : "/my-assets"
          }
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {isAdmin
            ? isOfficeAsset
              ? "Back to Office Assets"
              : "Back to Hardware"
            : "Back to My Assets"}
        </Link>
        {!isAdmin && <Badge variant="slate">Read-Only</Badge>}
      </div>

      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
          {asset.image_url && (
            <div className="aspect-[4/3] w-full sm:w-44 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-[#f6f8fa]">
              <img
                src={asset.image_url}
                alt={asset.name}
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 px-2.5 py-0.5 rounded-lg">
                {asset.asset_tag}
              </span>
              <StatusPill status={asset.lifecycle_status} />
              {asset.is_deleted && <Badge variant="rose">Deleted</Badge>}
            </div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900 mt-2">
              {asset.name}
            </h1>
            <div className="text-xs text-slate-500 font-mono mt-1">
              {asset.category_name} · S/N: {asset.serial_number || "-"}
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors"
              >
                <QrCode className="h-3.5 w-3.5 text-slate-500" />
                QR Code
              </button>
              {!asset.is_deleted && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 hover:border-blue-300 px-3.5 py-2 text-xs font-semibold text-blue-700 transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaintOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 hover:border-amber-300 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Maintenance
                  </button>
                </>
              )}
            </div>

            {!asset.is_deleted && (
              <button
                type="button"
                onClick={handleSoftDelete}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:border-rose-600 hover:text-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200/60">
          <div className="surface-subtle p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
              <User className="h-3.5 w-3.5 text-sky-600" /> Holder
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              {asset.holder_name || "In Stock"}
            </div>
            <div className="text-[11px] text-slate-500">
              {asset.holder_department || "-"}
            </div>
          </div>

          <div className="surface-subtle p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-teal-600" /> Location
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              {asset.location}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Cost {formatTHB(asset.purchase_cost)}
            </div>
          </div>

          <div className="surface-subtle p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-amber-600" /> Warranty
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              {formatThaiDate(asset.warranty_expiry_date)}
            </div>
            <div className="mt-1">
              {daysLeft === null || daysLeft === undefined ? (
                <span className="text-[11px] text-slate-500">N/A</span>
              ) : daysLeft < 0 ? (
                <Badge variant="rose">Expired ({Math.abs(daysLeft)}d)</Badge>
              ) : daysLeft <= 30 ? (
                <Badge variant="amber">{daysLeft}d left</Badge>
              ) : (
                <Badge variant="emerald">{daysLeft}d left</Badge>
              )}
            </div>
          </div>
        </div>

        {asset.notes && (
          <div className="surface-subtle px-3.5 py-2.5 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Notes:</span>{" "}
            {asset.notes}
          </div>
        )}
      </div>

      {/* Depreciation & Book Value */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <TrendingDown className="h-4 w-4 text-blue-600" />
            Depreciation &amp; Book Value (Straight-Line)
          </div>
          {dep.isFullyDepreciated ? (
            <Badge variant="slate">Fully Depreciated</Badge>
          ) : (
            <Badge variant="sky">
              {dep.depreciatedPct.toFixed(1)}% Depreciated
            </Badge>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-slate-500">
              Current Net Book Value (NBV)
            </span>
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              {formatTHB(dep.netBookValue)}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                dep.isFullyDepreciated ? "bg-slate-400" : "bg-blue-600"
              }`}
              style={{ width: `${dep.depreciatedPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="surface-subtle p-3">
            <div className="text-[11px] text-slate-500">Purchase Cost</div>
            <div className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatTHB(dep.purchaseCost)}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {formatThaiDate(asset.purchase_date)}
            </div>
          </div>

          <div className="surface-subtle p-3">
            <div className="text-[11px] text-slate-500">Accumulated Dep.</div>
            <div className="text-sm font-semibold text-amber-700 tabular-nums mt-0.5">
              -{formatTHB(dep.accumulatedDepreciation)}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
              {dep.daysElapsed} days used
            </div>
          </div>

          <div className="surface-subtle p-3">
            <div className="text-[11px] text-slate-500">Depreciation Rate</div>
            <div className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatTHB(dep.annualDepreciation)} / yr
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
              {formatTHB(dep.monthlyDepreciation)} / mo
            </div>
          </div>

          <div className="surface-subtle p-3">
            <div className="text-[11px] text-slate-500">Useful Life / Salvage</div>
            <div className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
              {dep.usefulLifeYears} yrs · {formatTHB(dep.salvageValue)}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              EOL: {formatThaiDate(dep.endOfLifeDate)}
            </div>
          </div>
        </div>
      </div>

      {/* Specs */}
      <div className="surface-card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
          <Cpu className="h-4 w-4 text-sky-600" />
          Specifications
        </div>
        {specEntries.length === 0 ? (
          <div className="text-xs text-slate-500">No specifications</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {specEntries.map(([key, val]) => (
              <div
                key={key}
                className="flex items-center justify-between surface-subtle px-3 py-2"
              >
                <span className="font-mono text-xs text-slate-600">{key}</span>
                <span className="text-xs font-medium text-slate-900 text-right">
                  {String(val)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bound Licenses */}
      {!isOfficeAsset && (
        <div className="surface-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
            <KeyRound className="h-4 w-4 text-teal-600" />
            Bound Licenses ({boundLicenses.length})
          </div>
          {boundLicenses.length === 0 ? (
            <div className="text-xs text-slate-500">No bound licenses</div>
          ) : (
            <div className="space-y-2">
              {boundLicenses.map((lic) => (
                <div
                  key={lic.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 surface-subtle p-3"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {lic.license_name}
                    </div>
                    <div className="text-xs text-slate-600">
                      {lic.vendor} · {lic.license_type}
                      {lic.user_name ? ` · ${lic.user_name}` : ""}
                    </div>
                  </div>
                  {lic.assigned_seat_key && (
                    <span className="font-mono text-[11px] bg-white/80 border border-white/90 px-2 py-1 rounded-lg text-slate-700 shadow-sm">
                      {lic.assigned_seat_key}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Signed Documents */}
      <div className="surface-card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
          <FileText className="h-4 w-4 text-sky-600" />
          Signed Documents ({documents.length})
        </div>
        {documents.length === 0 ? (
          <div className="text-xs text-slate-500">
            No signed borrow/return documents linked to this asset
          </div>
        ) : (
          <div className="space-y-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 surface-subtle p-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        doc.doc_type === "BORROW_FORM"
                          ? "sky"
                          : doc.doc_type === "RETURN_FORM"
                            ? "emerald"
                            : "slate"
                      }
                    >
                      {doc.doc_type === "BORROW_FORM"
                        ? "Borrow Form"
                        : doc.doc_type === "RETURN_FORM"
                          ? "Return Form"
                          : doc.doc_type === "BORROW_RETURN_FORM"
                            ? "Borrow / Return"
                            : "Other"}
                    </Badge>
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {doc.title}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
                    {doc.user_name && (
                      <Link
                        href={`/users/${doc.user_id}`}
                        className="text-sky-700 hover:underline font-medium"
                      >
                        {doc.user_name}
                      </Link>
                    )}
                    <span>· {formatThaiDateTime(doc.created_at)}</span>
                    {doc.uploaded_by_name && (
                      <span>· Uploaded by {doc.uploaded_by_name}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`/api/documents/${doc.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary h-8 px-2.5 py-1 text-xs"
                  >
                    Open
                  </a>
                  <a
                    href={`/api/documents/${doc.id}?download=1`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300/90 bg-white hover:border-slate-400 text-slate-700 transition-colors"
                    title="Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History */}
      <div className="surface-card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
          <Clock className="h-4 w-4 text-sky-600" />
          Audit History ({logs.length})
        </div>
        {logs.length === 0 ? (
          <div className="text-xs text-slate-500">No history</div>
        ) : (
          <div className="space-y-4 border-l-2 border-sky-200/80 pl-4 ml-2">
            {logs.map((log) => (
              <div key={log.id} className="relative">
                <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full bg-sky-500 ring-4 ring-white/90" />
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="sky">{log.action_type}</Badge>
                  {log.previous_status && log.new_status && (
                    <span className="text-xs font-mono text-slate-600">
                      {log.previous_status} → {log.new_status}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500 ml-auto">
                    {formatThaiDateTime(log.created_at)}
                  </span>
                </div>
                <p className="text-xs text-slate-700 mt-1">{log.notes || "-"}</p>
                <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-3">
                  <span>By: {log.actor_name}</span>
                  {log.holder_name && <span>Holder: {log.holder_name}</span>}
                  {log.repair_vendor && <span>Vendor: {log.repair_vendor}</span>}
                  {log.repair_cost && (
                    <span>Cost: {formatTHB(log.repair_cost)}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isAdmin && (
        <>
          <HardwareFormModal
            open={editOpen}
            onClose={() => setEditOpen(false)}
            onSaved={loadDetail}
            asset={asset}
            categories={categories}
            users={users}
            assetType={isOfficeAsset ? "OFFICE_ASSET" : "HARDWARE"}
          />
          <MaintenanceLogModal
            open={maintOpen}
            onClose={() => setMaintOpen(false)}
            onSaved={loadDetail}
            asset={asset}
            users={users}
          />
          <QrStickerModal
            open={qrOpen}
            onClose={() => setQrOpen(false)}
            asset={asset}
          />
        </>
      )}
    </div>
  );
}
