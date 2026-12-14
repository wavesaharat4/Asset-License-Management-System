"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  HardDrive,
  KeyRound,
  Plus,
  RotateCcw,
  ExternalLink,
  UserCheck,
  History,
  Search,
  Lock,
  FileText,
  FileCheck2,
  Upload,
  Eye,
  Download,
  Trash2,
} from "lucide-react";
import type {
  AssetDocumentRecord,
  AssetDocumentType,
  HardwareAssetRecord,
  LicenseAssignmentRecord,
  SoftwareLicenseRecord,
  UserRecord,
} from "@/types/itam";
import { formatThaiDate, formatThaiDateTime } from "@/lib/utils";
import { computeAvailableKeys, parseLicenseKeys } from "@/lib/license-keys";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Badge } from "@/components/ui/Badge";
import { StatusPill } from "@/components/ui/StatusPill";
import { Modal } from "@/components/ui/Modal";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";
import { CheckinModal } from "@/components/licenses/CheckinModal";
import { OffboardingReminderModal } from "@/components/licenses/OffboardingReminderModal";
import {
  AssetFormPdfModal,
  type PdfFormMode,
} from "@/components/users/AssetFormPdfModal";
import { UploadSignedDocModal } from "@/components/users/UploadSignedDocModal";

interface BatchCheckoutConfig {
  hardware_id: string;
  assigned_seat_key: string;
}

const DOC_TYPE_META: Record<
  AssetDocumentType,
  { label: string; variant: "emerald" | "sky" | "amber" | "slate" }
> = {
  BORROW_RETURN_FORM: { label: "Borrow / Return", variant: "emerald" },
  BORROW_FORM: { label: "Borrow Form", variant: "sky" },
  RETURN_FORM: { label: "Return Form", variant: "amber" },
  OTHER: { label: "Other", variant: "slate" },
};

function formatDocSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function UserDetailAssetsPage() {
  const params = useParams<{ id: string }>();
  const userId = params.id;

  const [user, setUser] = useState<UserRecord | null>(null);
  const [hardware, setHardware] = useState<HardwareAssetRecord[]>([]);
  const [assignments, setAssignments] = useState<LicenseAssignmentRecord[]>([]);
  const [documents, setDocuments] = useState<AssetDocumentRecord[]>([]);
  const [allLicenses, setAllLicenses] = useState<SoftwareLicenseRecord[]>([]);
  const [allHardware, setAllHardware] = useState<HardwareAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showReturnedHistory, setShowReturnedHistory] = useState(false);

  const [selectedReturnHwIds, setSelectedReturnHwIds] = useState<string[]>([]);
  const [selectedReturnAssignIds, setSelectedReturnAssignIds] = useState<
    string[]
  >([]);

  const [assignHwOpen, setAssignHwOpen] = useState(false);
  const [assignHwSearch, setAssignHwSearch] = useState("");
  const [selectedAssignHwIds, setSelectedAssignHwIds] = useState<string[]>([]);
  const [hwNotes, setHwNotes] = useState("");
  const [hwSaving, setHwSaving] = useState(false);
  const [assignHwError, setAssignHwError] = useState<string | null>(null);

  const [returningHw, setReturningHw] = useState(false);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutSearch, setCheckoutSearch] = useState("");
  const [selectedCheckoutLicMap, setSelectedCheckoutLicMap] = useState<
    Record<string, BatchCheckoutConfig>
  >({});
  const [checkoutNotes, setCheckoutNotes] = useState("");
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [batchCheckinOpen, setBatchCheckinOpen] = useState(false);
  const [batchCheckinNotes, setBatchCheckinNotes] = useState("");
  const [batchCheckinSaving, setBatchCheckinSaving] = useState(false);
  const [batchCheckinError, setBatchCheckinError] = useState<string | null>(
    null
  );

  const [checkinTarget, setCheckinTarget] = useState<{
    license: SoftwareLicenseRecord;
    assignment: LicenseAssignmentRecord;
  } | null>(null);
  const [reminderLicenses, setReminderLicenses] = useState<
    SoftwareLicenseRecord[]
  >([]);

  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfModalMode, setPdfModalMode] = useState<PdfFormMode>("BORROW");
  const [pdfModalAssets, setPdfModalAssets] = useState<HardwareAssetRecord[]>(
    []
  );

  const [uploadDocOpen, setUploadDocOpen] = useState(false);
  const [uploadDocDefaultType, setUploadDocDefaultType] =
    useState<AssetDocumentType>("BORROW_FORM");
  const [uploadDocDefaultAssetIds, setUploadDocDefaultAssetIds] = useState<
    string[]
  >([]);
  const [uploadDocAssetOptions, setUploadDocAssetOptions] = useState<
    HardwareAssetRecord[]
  >([]);
  const [previewDoc, setPreviewDoc] = useState<AssetDocumentRecord | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, lRes, hRes, dRes] = await Promise.all([
        fetch(`/api/users/${userId}`),
        fetch("/api/licenses"),
        fetch("/api/hardware"),
        fetch(`/api/users/${userId}/documents`),
      ]);
      const uData = await uRes.json();
      if (!uRes.ok) throw new Error(uData.error || "User not found");
      setUser(uData.user);
      setHardware(uData.hardware || []);
      setAssignments(uData.licenseAssignments || []);
      setSelectedReturnHwIds([]);
      setSelectedReturnAssignIds([]);

      if (lRes.ok) setAllLicenses((await lRes.json()).licenses || []);
      if (hRes.ok) setAllHardware((await hRes.json()).assets || []);
      if (dRes.ok) setDocuments((await dRes.json()).documents || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableHardware = allHardware.filter(
    (h) =>
      !h.is_deleted &&
      !h.assigned_to_user_id &&
      h.lifecycle_status !== "RETIRED"
  );

  const availableLicenses = allLicenses.filter(
    (l) => l.status === "ACTIVE" && l.total_seats - l.assigned_seats > 0
  );

  const activeAssignments = assignments.filter((a) => a.is_active);
  const returnableActiveAssignments = activeAssignments.filter(
    (a) => a.license_type !== "OEM"
  );
  const returnedAssignments = assignments.filter((a) => !a.is_active);
  const displayedAssignments = showReturnedHistory
    ? assignments
    : activeAssignments;

  const hwPagination = usePagination(hardware, 10);
  const assignPagination = usePagination(displayedAssignments, 10);
  const docsPagination = usePagination(documents, 10);

  function toggleReturnHw(id: string) {
    setSelectedReturnHwIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleAllReturnHw() {
    if (selectedReturnHwIds.length === hardware.length) {
      setSelectedReturnHwIds([]);
    } else {
      setSelectedReturnHwIds(hardware.map((h) => h.id));
    }
  }

  const filteredAvailableHw = availableHardware.filter((h) => {
    const t = assignHwSearch.trim().toLowerCase();
    if (!t) return true;
    return (
      h.asset_tag.toLowerCase().includes(t) ||
      h.name.toLowerCase().includes(t) ||
      (h.serial_number || "").toLowerCase().includes(t)
    );
  });

  function toggleAssignHw(id: string) {
    setSelectedAssignHwIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function openAssignHardwareModal() {
    setSelectedAssignHwIds([]);
    setAssignHwSearch("");
    setHwNotes("");
    setAssignHwError(null);
    setAssignHwOpen(true);
  }

  async function handleBatchAssignHardware(e: React.FormEvent) {
    e.preventDefault();
    if (selectedAssignHwIds.length === 0) {
      setAssignHwError("Select at least 1 hardware asset");
      return;
    }
    const confirmed = await confirmAction({
      title: "Assign hardware assets?",
      text: `Assign ${selectedAssignHwIds.length} device(s) to ${user?.full_name || "this user"}?`,
      confirmText: "Confirm Assignment",
      variant: "primary",
    });
    if (!confirmed) return;

    setHwSaving(true);
    setAssignHwError(null);
    const newlyAssigned = availableHardware.filter((h) =>
      selectedAssignHwIds.includes(h.id)
    );
    try {
      const res = await fetch(`/api/users/${userId}/batch-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASSIGN_HARDWARE",
          hardware_ids: selectedAssignHwIds,
          notes: hwNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign hardware");
      setAssignHwOpen(false);
      await loadData();
      const printNow = await confirmAction({
        title: "Hardware assigned!",
        text: "Generate a printable Borrow Form (PDF) for signing now?",
        confirmText: "Create Borrow Form (PDF)",
        cancelText: "Later",
        variant: "primary",
      });
      if (printNow) {
        setPdfModalMode("BORROW");
        setPdfModalAssets(newlyAssigned);
        setPdfModalOpen(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setAssignHwError(msg);
      await showError("Assignment Failed", msg);
    } finally {
      setHwSaving(false);
    }
  }

  async function handleReturnHardwareBatch(hwIds: string[]) {
    if (hwIds.length === 0) return;
    const confirmed = await confirmAction({
      title: "Return hardware to stock?",
      text: `Return ${hwIds.length} item(s) to inventory (status will change to IN_STOCK).`,
      confirmText: "Confirm Return",
      variant: "warning",
    });
    if (!confirmed) return;

    setReturningHw(true);
    setError(null);
    const returnedAssets = hardware.filter((h) => hwIds.includes(h.id));
    try {
      const res = await fetch(`/api/users/${userId}/batch-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RETURN_HARDWARE",
          hardware_ids: hwIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to return hardware");
      await loadData();
      const printNow = await confirmAction({
        title: "Hardware returned!",
        text: "Generate a printable Return Form (PDF) for signing now?",
        confirmText: "Create Return Form (PDF)",
        cancelText: "Later",
        variant: "primary",
      });
      if (printNow) {
        setPdfModalMode("RETURN");
        setPdfModalAssets(returnedAssets);
        setPdfModalOpen(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Return Failed", msg);
    } finally {
      setReturningHw(false);
    }
  }

  function openPdfFormForSelected() {
    const targetAssets =
      selectedReturnHwIds.length > 0
        ? hardware.filter((h) => selectedReturnHwIds.includes(h.id))
        : hardware;
    setPdfModalMode("BORROW");
    setPdfModalAssets(targetAssets);
    setPdfModalOpen(true);
  }

  function openUploadDocModal(
    defaultType: AssetDocumentType = "BORROW_FORM",
    selectedAssets: HardwareAssetRecord[] = []
  ) {
    const mergedMap = new Map<string, HardwareAssetRecord>();
    for (const a of hardware) mergedMap.set(a.id, a);
    for (const a of selectedAssets) mergedMap.set(a.id, a);
    setUploadDocDefaultType(defaultType);
    setUploadDocAssetOptions(Array.from(mergedMap.values()));
    setUploadDocDefaultAssetIds(selectedAssets.map((a) => a.id));
    setUploadDocOpen(true);
  }

  async function handleDeleteDocument(doc: AssetDocumentRecord) {
    const confirmed = await confirmAction({
      title: "Delete attached document?",
      text: `Are you sure you want to delete "${doc.title}" (${doc.file_name})?`,
      confirmText: "Confirm Delete",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to delete document");
      await loadData();
      await showSuccess("Document deleted successfully");
    } catch (err) {
      await showError(
        "Delete Failed",
        err instanceof Error ? err.message : "Something went wrong"
      );
    }
  }

  const filteredAvailableLicenses = availableLicenses.filter((l) => {
    const t = checkoutSearch.trim().toLowerCase();
    if (!t) return true;
    return (
      l.license_name.toLowerCase().includes(t) ||
      l.vendor.toLowerCase().includes(t) ||
      l.license_type.toLowerCase().includes(t)
    );
  });

  function openCheckoutLicenseModal() {
    setSelectedCheckoutLicMap({});
    setCheckoutSearch("");
    setCheckoutNotes("");
    setCheckoutError(null);
    setCheckoutOpen(true);
  }

  function toggleCheckoutLicense(lic: SoftwareLicenseRecord) {
    setSelectedCheckoutLicMap((prev) => {
      if (prev[lic.id]) {
        const next = { ...prev };
        delete next[lic.id];
        return next;
      }
      return {
        ...prev,
        [lic.id]: {
          hardware_id: "",
          assigned_seat_key:
            lic.key_mode === "VOLUME_KEY" && lic.license_key
              ? lic.license_key
              : "",
        },
      };
    });
  }

  function updateCheckoutItemConfig(
    licId: string,
    field: keyof BatchCheckoutConfig,
    value: string
  ) {
    setSelectedCheckoutLicMap((prev) => ({
      ...prev,
      [licId]: {
        ...(prev[licId] ?? { hardware_id: "", assigned_seat_key: "" }),
        [field]: value,
      },
    }));
  }

  async function handleBatchCheckoutLicenses(e: React.FormEvent) {
    e.preventDefault();
    const selectedEntries = Object.entries(selectedCheckoutLicMap);
    if (selectedEntries.length === 0) {
      setCheckoutError("Select at least 1 software license");
      return;
    }
    const confirmed = await confirmAction({
      title: "Confirm software license checkout?",
      text: `Check out ${selectedEntries.length} license(s) to ${user?.full_name || "this user"}?`,
      confirmText: "Confirm Checkout",
      variant: "primary",
    });
    if (!confirmed) return;

    setCheckoutSaving(true);
    setCheckoutError(null);
    try {
      const items = selectedEntries.map(([license_id, cfg]) => ({
        license_id,
        hardware_id: cfg.hardware_id || null,
        assigned_seat_key: cfg.assigned_seat_key || null,
      }));

      const res = await fetch(`/api/users/${userId}/batch-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHECKOUT_LICENSES",
          items,
          notes: checkoutNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check-out failed");
      setCheckoutOpen(false);
      await loadData();
      await showSuccess("Software licenses checked out");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setCheckoutError(msg);
      await showError("Checkout Failed", msg);
    } finally {
      setCheckoutSaving(false);
    }
  }

  function toggleReturnAssign(id: string) {
    setSelectedReturnAssignIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleAllReturnAssign() {
    if (
      returnableActiveAssignments.length > 0 &&
      selectedReturnAssignIds.length === returnableActiveAssignments.length
    ) {
      setSelectedReturnAssignIds([]);
    } else {
      setSelectedReturnAssignIds(returnableActiveAssignments.map((a) => a.id));
    }
  }

  async function handleConfirmBatchCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (selectedReturnAssignIds.length === 0) return;
    const confirmed = await confirmAction({
      title: "Confirm software license check-in?",
      text: `Check in ${selectedReturnAssignIds.length} license assignment(s)?`,
      confirmText: "Confirm Check-in",
      variant: "warning",
    });
    if (!confirmed) return;

    setBatchCheckinSaving(true);
    setBatchCheckinError(null);
    try {
      const res = await fetch(`/api/users/${userId}/batch-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHECKIN_LICENSES",
          assignment_ids: selectedReturnAssignIds,
          notes: batchCheckinNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check-in failed");
      setBatchCheckinOpen(false);
      setBatchCheckinNotes("");
      await loadData();
      await showSuccess("Software licenses checked in");
      if (Array.isArray(data.licenses) && data.licenses.length > 0) {
        setReminderLicenses(data.licenses);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setBatchCheckinError(msg);
      await showError("Check-in Failed", msg);
    } finally {
      setBatchCheckinSaving(false);
    }
  }

  function triggerSingleCheckin(assignment: LicenseAssignmentRecord) {
    const matchedLic = allLicenses.find((l) => l.id === assignment.license_id);
    const fallbackLicense: SoftwareLicenseRecord = matchedLic ?? {
      id: assignment.license_id,
      license_name: assignment.license_name || "-",
      category_id: "",
      vendor: assignment.vendor || "-",
      license_type: assignment.license_type || "SUBSCRIPTION",
      expiry_mode: "CONTRACT_DATE",
      key_mode: assignment.license_key_mode || "IDENTITY_BASED",
      license_key: null,
      total_seats: 0,
      assigned_seats: 0,
      validity_days: null,
      purchase_cost: 0,
      start_date: null,
      expiry_date: assignment.license_expiry_date || null,
      status: "ACTIVE",
      notes: null,
      created_at: "",
      updated_at: "",
    };
    setCheckinTarget({ license: fallbackLicense, assignment });
  }

  if (loading) {
    return (
      <div className="surface-card p-8 text-center text-sm text-slate-600">
        Loading...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="surface-card p-6 text-center text-sm text-rose-700 border-rose-200/90">
        {error || "User not found"}
      </div>
    );
  }

  const selectedCheckoutCount = Object.keys(selectedCheckoutLicMap).length;
  const selectedBatchCheckinItems = activeAssignments.filter((a) =>
    selectedReturnAssignIds.includes(a.id)
  );

  return (
    <div className="space-y-6">
      <Link
        href="/users"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Users
      </Link>

      {/* User Card */}
      <div className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold bg-sky-100/80 text-sky-800 border border-sky-200/80 backdrop-blur-sm px-2.5 py-0.5 rounded-full">
              {user.employee_code}
            </span>
            <Badge variant={user.role === "ADMIN" ? "indigo" : "slate"}>
              {user.role}
            </Badge>
            <Badge variant={user.is_active ? "emerald" : "rose"}>
              {user.is_active ? "Active" : "Inactive"}
            </Badge>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            {user.full_name}
          </h1>
          <p className="text-xs text-slate-600">
            {user.email} · {user.department}
            {user.position ? ` · ${user.position}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!user.is_active || availableHardware.length === 0}
            onClick={openAssignHardwareModal}
            className="btn-secondary text-xs"
          >
            <HardDrive className="h-4 w-4 text-sky-600" />
            Assign Hardware
          </button>
          <button
            type="button"
            disabled={!user.is_active || availableLicenses.length === 0}
            onClick={openCheckoutLicenseModal}
            className="btn-primary text-xs"
          >
            <Plus className="h-4 w-4" />
            Check-out Licenses
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Bound Hardware */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-white/80 bg-white/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-sky-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Assigned Hardware ({hardware.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPdfFormForSelected}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <FileText className="h-3.5 w-3.5 text-sky-600" />
              Print Borrow/Return Form
              {selectedReturnHwIds.length > 0
                ? ` (${selectedReturnHwIds.length})`
                : ""}
            </button>
            {selectedReturnHwIds.length > 0 && (
              <button
                type="button"
                disabled={returningHw}
                onClick={() => handleReturnHardwareBatch(selectedReturnHwIds)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-100/85 hover:bg-amber-200/90 backdrop-blur-sm text-amber-900 px-3 py-1.5 text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Return Selected ({selectedReturnHwIds.length})
              </button>
            )}
            <span className="text-xs text-slate-600">
              In stock: {availableHardware.length}
            </span>
          </div>
        </div>

        {hardware.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600">
            No hardware assigned
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/50 border-b border-white/80 text-xs font-medium text-slate-700">
                <tr>
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={
                        hardware.length > 0 &&
                        selectedReturnHwIds.length === hardware.length
                      }
                      onChange={toggleAllReturnHw}
                      aria-label="Select all hardware"
                    />
                  </th>
                  <th className="px-4 py-3">Asset Tag / Device</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Warranty</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/55">
                {hwPagination.paginatedItems.map((h) => (
                  <tr
                    key={h.id}
                    className="hover:bg-white/70 transition-colors"
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedReturnHwIds.includes(h.id)}
                        onChange={() => toggleReturnHw(h.id)}
                        aria-label={`Select ${h.asset_tag}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/hardware/${h.id}`}
                        className="font-mono text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline inline-flex items-center gap-1"
                      >
                        {h.asset_tag}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      <div className="font-medium text-slate-900">{h.name}</div>
                      <div className="text-[11px] font-mono text-slate-600">
                        {h.serial_number}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {h.category_name}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={h.lifecycle_status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {h.location}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {formatThaiDate(h.warranty_expiry_date)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={returningHw}
                        onClick={() => handleReturnHardwareBatch([h.id])}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Return
                      </button>
                    </td>
                  </tr>
                ))}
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
          </>
        )}
      </section>

      {/* Bound Licenses */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-white/80 bg-white/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Assigned Software Licenses ({activeAssignments.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedReturnAssignIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBatchCheckinError(null);
                  setBatchCheckinNotes("");
                  setBatchCheckinOpen(true);
                }}
                className="btn-danger px-3 py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Check-in Selected ({selectedReturnAssignIds.length})
              </button>
            )}
            {returnedAssignments.length > 0 && (
              <button
                type="button"
                onClick={() => setShowReturnedHistory((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <History className="h-3.5 w-3.5" />
                {showReturnedHistory
                  ? "Hide History"
                  : `History (${returnedAssignments.length})`}
              </button>
            )}
          </div>
        </div>

        {displayedAssignments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600">
            No software licenses assigned
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/50 border-b border-white/80 text-xs font-medium text-slate-700">
                <tr>
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      disabled={returnableActiveAssignments.length === 0}
                      checked={
                        returnableActiveAssignments.length > 0 &&
                        selectedReturnAssignIds.length ===
                          returnableActiveAssignments.length
                      }
                      onChange={toggleAllReturnAssign}
                      aria-label="Select all licenses"
                    />
                  </th>
                  <th className="px-4 py-3">Software</th>
                  <th className="px-4 py-3">Bound Hardware</th>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Assigned / Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/55">
                {assignPagination.paginatedItems.map((a) => {
                  const isOem = a.license_type === "OEM";
                  const canSelect = a.is_active && !isOem;
                  return (
                    <tr
                      key={a.id}
                      className="hover:bg-white/70 transition-colors"
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          disabled={!canSelect}
                          checked={selectedReturnAssignIds.includes(a.id)}
                          onChange={() => toggleReturnAssign(a.id)}
                          title={
                            isOem
                              ? "OEM license is permanently bound to hardware and cannot be checked in"
                              : undefined
                          }
                          aria-label={`Select ${a.license_name}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/licenses/${a.license_id}`}
                          className="font-medium text-slate-900 hover:text-sky-700 transition-colors"
                        >
                          {a.license_name}
                        </Link>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs text-slate-600">
                            {a.vendor}
                          </span>
                          {a.license_type && (
                            <Badge variant={isOem ? "amber" : "sky"}>
                              {a.license_type}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {a.hardware_id ? (
                          <Link
                            href={`/hardware/${a.hardware_id}`}
                            className="font-mono text-xs font-medium text-sky-700 hover:text-sky-900 hover:underline"
                          >
                            {a.hardware_asset_tag}
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-500">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {a.assigned_seat_key || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>Out: {formatThaiDateTime(a.assigned_at)}</div>
                        {(a.seat_expiry_date || a.license_expiry_date) && (
                          <div className="text-amber-700">
                            Exp:{" "}
                            {formatThaiDate(
                              a.seat_expiry_date || a.license_expiry_date
                            )}
                          </div>
                        )}
                        {a.returned_at && (
                          <div className="text-rose-600">
                            In: {formatThaiDateTime(a.returned_at)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={a.is_active ? "emerald" : "slate"}>
                          {a.is_active ? "Active" : "Returned"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {a.is_active &&
                          (isOem ? (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium"
                              title="Permanently bound to hardware (OEM)"
                            >
                              <Lock className="h-3 w-3" />
                              OEM Lock
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => triggerSingleCheckin(a)}
                              className="btn-danger px-2.5 py-1.5 text-xs"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Check-in
                            </button>
                          ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={assignPagination.page}
            pageSize={assignPagination.pageSize}
            totalItems={assignPagination.totalItems}
            totalPages={assignPagination.totalPages}
            onPageChange={assignPagination.setPage}
            onPageSizeChange={assignPagination.setPageSize}
          />
          </>
        )}
      </section>

      {/* Signed Borrow / Return Forms */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-white/80 bg-white/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Signed Borrow / Return Forms ({documents.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPdfFormForSelected}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <FileText className="h-3.5 w-3.5 text-sky-600" />
              Create PDF Form
            </button>
            <button
              type="button"
              onClick={() =>
                openUploadDocModal("BORROW_RETURN_FORM", hardware)
              }
              className="btn-primary px-3 py-1.5 text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Signed Form
            </button>
          </div>
        </div>

        {documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600">
            No signed forms uploaded yet — click Create PDF Form to print, sign, and archive it here.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/50 border-b border-white/80 text-xs font-medium text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Document Title &amp; File</th>
                    <th className="px-4 py-3">Related Assets</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3">Uploaded</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/55">
                  {docsPagination.paginatedItems.map((doc) => {
                    const meta =
                      DOC_TYPE_META[doc.doc_type] || DOC_TYPE_META.OTHER;
                    return (
                      <tr
                        key={doc.id}
                        className="hover:bg-white/70 transition-colors"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {doc.title}
                          </div>
                          <div className="text-[11px] font-mono text-slate-600">
                            {doc.file_name}
                          </div>
                          {doc.notes && (
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {doc.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                          {doc.linked_assets && doc.linked_assets.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {doc.linked_assets.map((asset) => (
                                <Link
                                  key={asset.id}
                                  href={`/hardware/${asset.id}`}
                                  title={asset.name}
                                  className="inline-flex items-center rounded-lg border border-sky-200/90 bg-sky-50/80 px-2 py-0.5 font-mono text-[11px] font-medium text-sky-800 hover:bg-sky-100 transition-colors"
                                >
                                  {asset.asset_tag}
                                </Link>
                              ))}
                            </div>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {formatDocSize(doc.file_size)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          <div>{formatThaiDateTime(doc.created_at)}</div>
                          {doc.uploaded_by_name && (
                            <div className="text-[11px] text-slate-500">
                              By: {doc.uploaded_by_name}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="btn-secondary h-8 px-2.5 py-1 text-xs"
                              title="Preview"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Preview
                            </button>
                            <a
                              href={`/api/documents/${doc.id}?download=1`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300/90 bg-white/85 hover:border-slate-400 hover:bg-white text-slate-700 shadow-sm transition-colors"
                              aria-label={`Download ${doc.title}`}
                              title="Download"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200/90 bg-rose-50/85 hover:bg-rose-100/90 text-rose-700 transition-colors"
                              aria-label={`Delete ${doc.title}`}
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={docsPagination.page}
              pageSize={docsPagination.pageSize}
              totalItems={docsPagination.totalItems}
              totalPages={docsPagination.totalPages}
              onPageChange={docsPagination.setPage}
              onPageSizeChange={docsPagination.setPageSize}
            />
          </>
        )}
      </section>

      {/* Multi-Select Assign Hardware Modal */}
      <Modal
        open={assignHwOpen}
        onClose={() => setAssignHwOpen(false)}
        title={`Assign Hardware: ${user.full_name}`}
        subtitle="Select multiple hardware devices to assign at once"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleBatchAssignHardware} className="space-y-4">
          {assignHwError && (
            <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
              {assignHwError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={assignHwSearch}
                onChange={(e) => setAssignHwSearch(e.target.value)}
                placeholder="Search tag, name, S/N..."
                className="input-dark pl-9"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  setSelectedAssignHwIds(filteredAvailableHw.map((h) => h.id))
                }
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                All ({filteredAvailableHw.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedAssignHwIds([])}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-white/80 divide-y divide-slate-200/55 bg-white/60 backdrop-blur-md">
            {filteredAvailableHw.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-600">
                No available hardware in stock
              </div>
            ) : (
              filteredAvailableHw.map((h) => {
                const checked = selectedAssignHwIds.includes(h.id);
                return (
                  <label
                    key={h.id}
                    className={`flex items-start gap-3 p-3 cursor-pointer transition-colors ${
                      checked ? "bg-sky-50/90" : "hover:bg-white/80"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAssignHw(h.id)}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-sky-700">
                          {h.asset_tag}
                        </span>
                        <span className="text-xs font-medium text-slate-900 truncate">
                          {h.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 font-mono">
                        {h.category_name} · {h.serial_number}
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes
            </label>
            <input
              type="text"
              value={hwNotes}
              onChange={(e) => setHwNotes(e.target.value)}
              className="input-dark"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/75">
            <span className="text-xs text-slate-600">
              Selected {selectedAssignHwIds.length} item(s)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAssignHwOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={hwSaving || selectedAssignHwIds.length === 0}
                className="btn-primary"
              >
                <UserCheck className="h-4 w-4" />
                {hwSaving
                  ? "Assigning..."
                  : `Assign (${selectedAssignHwIds.length})`}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Multi-Select Checkout Software Licenses Modal */}
      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title={`Check-out Licenses: ${user.full_name}`}
        subtitle="Select multiple software licenses to check out at once"
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleBatchCheckoutLicenses} className="space-y-4">
          {checkoutError && (
            <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
              {checkoutError}
            </div>
          )}

          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={checkoutSearch}
              onChange={(e) => setCheckoutSearch(e.target.value)}
              placeholder="Search license, vendor..."
              className="input-dark pl-9"
            />
          </div>

          <div className="max-h-80 overflow-y-auto rounded-xl border border-white/80 divide-y divide-slate-200/55 bg-white/60 backdrop-blur-md">
            {filteredAvailableLicenses.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-600">
                No available licenses
              </div>
            ) : (
              filteredAvailableLicenses.map((lic) => {
                const cfg = selectedCheckoutLicMap[lic.id];
                const checked = Boolean(cfg);
                const avail = lic.total_seats - lic.assigned_seats;
                const isOem = lic.license_type === "OEM";
                const isIndividualKeys = lic.key_mode === "INDIVIDUAL_KEYS";
                const alreadyHeldByUser =
                  !isOem && activeAssignments.some((a) => a.license_id === lic.id);
                const activeHardwareIds = new Set(lic.active_hardware_ids || []);
                const poolKeys = parseLicenseKeys(lic.license_key);
                const availableKeys =
                  lic.available_keys ??
                  computeAvailableKeys(
                    lic.key_mode,
                    lic.license_key,
                    lic.used_keys
                  );
                const noKeysAvailable =
                  isIndividualKeys &&
                  poolKeys.length > 0 &&
                  availableKeys.length === 0;
                const disabledItem = alreadyHeldByUser || noKeysAvailable;

                return (
                  <div
                    key={lic.id}
                    className={`p-3 space-y-2.5 transition-colors ${
                      checked
                        ? "bg-sky-50/90"
                        : disabledItem
                          ? "opacity-55"
                          : "hover:bg-white/80"
                    }`}
                  >
                    <label
                      className={`flex items-start gap-3 ${
                        disabledItem && !checked
                          ? "cursor-not-allowed"
                          : "cursor-pointer"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabledItem && !checked}
                        onChange={() => toggleCheckoutLicense(lic)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {lic.license_name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {alreadyHeldByUser && (
                              <Badge variant="amber">Already Assigned</Badge>
                            )}
                            {!alreadyHeldByUser && noKeysAvailable && (
                              <Badge variant="rose">No Keys Left</Badge>
                            )}
                            <Badge variant={isOem ? "amber" : "sky"}>
                              {lic.license_type}
                            </Badge>
                            <span className="text-xs font-medium text-emerald-700">
                              {avail}/{lic.total_seats} left
                            </span>
                          </div>
                        </div>
                        <div className="text-xs text-slate-600">
                          {lic.vendor}
                        </div>
                      </div>
                    </label>

                    {checked && (
                      <div className="ml-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Bind Hardware{" "}
                            {isOem && (
                              <span className="text-rose-500">
                                * (Required for OEM)
                              </span>
                            )}
                          </label>
                          <select
                            required={isOem}
                            value={cfg.hardware_id}
                            onChange={(e) =>
                              updateCheckoutItemConfig(
                                lic.id,
                                "hardware_id",
                                e.target.value
                              )
                            }
                            className="input-dark py-1.5 text-xs"
                          >
                            <option value="">-- Optional --</option>
                            {hardware.length > 0 && (
                              <optgroup label="User's Hardware">
                                {hardware.map((h) => {
                                  const bound = activeHardwareIds.has(h.id);
                                  return (
                                    <option
                                      key={h.id}
                                      value={h.id}
                                      disabled={bound}
                                    >
                                      {h.asset_tag} · {h.name}
                                      {bound ? " (Already bound)" : ""}
                                    </option>
                                  );
                                })}
                              </optgroup>
                            )}
                            <optgroup label="Other Hardware">
                              {allHardware
                                .filter(
                                  (h) =>
                                    !h.is_deleted &&
                                    !hardware.some((own) => own.id === h.id)
                                )
                                .map((h) => {
                                  const bound = activeHardwareIds.has(h.id);
                                  return (
                                    <option
                                      key={h.id}
                                      value={h.id}
                                      disabled={bound}
                                    >
                                      {h.asset_tag} · {h.name}
                                      {bound ? " (Already bound)" : ""}
                                    </option>
                                  );
                                })}
                            </optgroup>
                          </select>
                        </div>

                        {lic.key_mode !== "IDENTITY_BASED" && (
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              License Key{" "}
                              {isIndividualKeys ? (
                                <span className="text-rose-500">*</span>
                              ) : (
                                ""
                              )}
                            </label>
                            {isIndividualKeys && poolKeys.length > 0 ? (
                              <select
                                required
                                value={cfg.assigned_seat_key}
                                onChange={(e) =>
                                  updateCheckoutItemConfig(
                                    lic.id,
                                    "assigned_seat_key",
                                    e.target.value
                                  )
                                }
                                className="input-dark py-1.5 text-xs font-mono"
                              >
                                <option value="">
                                  -- Select key ({availableKeys.length} available) --
                                </option>
                                {availableKeys.map((k) => (
                                  <option key={k} value={k}>
                                    {k}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                required={isIndividualKeys}
                                value={cfg.assigned_seat_key}
                                onChange={(e) =>
                                  updateCheckoutItemConfig(
                                    lic.id,
                                    "assigned_seat_key",
                                    e.target.value
                                  )
                                }
                                placeholder="XXXXX-XXXXX-XXXXX"
                                className="input-dark py-1.5 text-xs font-mono"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes
            </label>
            <input
              type="text"
              value={checkoutNotes}
              onChange={(e) => setCheckoutNotes(e.target.value)}
              className="input-dark"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/75">
            <span className="text-xs text-slate-600">
              Selected {selectedCheckoutCount} license(s)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={checkoutSaving || selectedCheckoutCount === 0}
                className="btn-primary"
              >
                {checkoutSaving
                  ? "Processing..."
                  : `Check-out (${selectedCheckoutCount})`}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Batch Check-in Confirmation Modal */}
      <Modal
        open={batchCheckinOpen}
        onClose={() => setBatchCheckinOpen(false)}
        title={`Check-in Selected (${selectedBatchCheckinItems.length})`}
      >
        <form onSubmit={handleConfirmBatchCheckin} className="space-y-4">
          {batchCheckinError && (
            <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
              {batchCheckinError}
            </div>
          )}

          <div className="max-h-52 overflow-y-auto surface-subtle p-3 space-y-2">
            {selectedBatchCheckinItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/80 bg-white/75 backdrop-blur-sm px-3 py-2 text-xs flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {item.license_name}
                  </div>
                  <div className="text-slate-600">
                    {item.vendor}
                    {item.hardware_asset_tag
                      ? ` · ${item.hardware_asset_tag}`
                      : ""}
                  </div>
                </div>
                <Badge variant="sky">{item.license_type}</Badge>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason / Notes
            </label>
            <input
              type="text"
              value={batchCheckinNotes}
              onChange={(e) => setBatchCheckinNotes(e.target.value)}
              className="input-dark"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-white/75">
            <button
              type="button"
              onClick={() => setBatchCheckinOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={batchCheckinSaving}
              className="btn-danger"
            >
              {batchCheckinSaving
                ? "Processing..."
                : `Confirm Check-in (${selectedBatchCheckinItems.length})`}
            </button>
          </div>
        </form>
      </Modal>

      <CheckinModal
        open={Boolean(checkinTarget)}
        onClose={() => setCheckinTarget(null)}
        onCheckedIn={(updatedLic) => {
          loadData();
          setReminderLicenses([updatedLic]);
        }}
        license={checkinTarget?.license || null}
        assignment={checkinTarget?.assignment || null}
      />

      <OffboardingReminderModal
        open={reminderLicenses.length > 0}
        onClose={() => setReminderLicenses([])}
        licenses={reminderLicenses}
      />

      <AssetFormPdfModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        user={user}
        assets={pdfModalAssets}
        mode={pdfModalMode}
        activeLicenses={activeAssignments}
        onOpenUpload={(activeMode) => {
          setPdfModalOpen(false);
          const nextDocType: AssetDocumentType =
            activeMode === "BORROW" ? "BORROW_FORM" : "RETURN_FORM";
          openUploadDocModal(nextDocType, pdfModalAssets);
        }}
      />

      <UploadSignedDocModal
        open={uploadDocOpen}
        onClose={() => setUploadDocOpen(false)}
        onUploaded={loadData}
        user={user}
        defaultDocType={uploadDocDefaultType}
        availableAssets={uploadDocAssetOptions}
        defaultSelectedAssetIds={uploadDocDefaultAssetIds}
      />

      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || "Document Preview"}
        subtitle={previewDoc ? `${previewDoc.file_name} (${formatDocSize(previewDoc.file_size)})` : undefined}
        maxWidthClass="max-w-4xl"
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.mime_type === "application/pdf" ? (
              <iframe
                src={`/api/documents/${previewDoc.id}`}
                title={previewDoc.title}
                className="w-full h-[70vh] rounded-xl border border-white/80 bg-white"
              />
            ) : (
              <div className="rounded-xl border border-white/80 bg-white/70 backdrop-blur-sm p-3 flex justify-center">
                <img
                  src={`/api/documents/${previewDoc.id}`}
                  alt={previewDoc.title}
                  className="max-h-[70vh] w-auto rounded-lg object-contain"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-white/75">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="btn-secondary"
              >
                Close
              </button>
              <a
                href={`/api/documents/${previewDoc.id}?download=1`}
                className="btn-primary"
              >
                <Download className="h-4 w-4" />
                Download
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
