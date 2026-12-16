"use client";

import { useEffect, useState } from "react";
import type {
  CategoryRecord,
  ExpiryMode,
  KeyMode,
  LicenseStatus,
  LicenseType,
  SoftwareLicenseRecord,
} from "@/types/itam";
import { toInputDate } from "@/lib/utils";
import { parseLicenseKeys } from "@/lib/license-keys";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Modal } from "@/components/ui/Modal";

interface LicenseFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  license: SoftwareLicenseRecord | null;
  categories: CategoryRecord[];
}

export function LicenseFormModal({
  open,
  onClose,
  onSaved,
  license,
  categories,
}: LicenseFormModalProps) {
  const swCategories = categories.filter((c) => c.type === "SOFTWARE");

  const [licenseName, setLicenseName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [vendor, setVendor] = useState("");
  const [licenseType, setLicenseType] = useState<LicenseType>("SUBSCRIPTION");
  const [expiryMode, setExpiryMode] = useState<ExpiryMode>("CONTRACT_DATE");
  const [keyMode, setKeyMode] = useState<KeyMode>("IDENTITY_BASED");
  const [licenseKey, setLicenseKey] = useState("");
  const [totalSeats, setTotalSeats] = useState("10");
  const [validityDays, setValidityDays] = useState("365");
  const [purchaseCost, setPurchaseCost] = useState("0");
  const [startDate, setStartDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [status, setStatus] = useState<LicenseStatus>("ACTIVE");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (license) {
      setLicenseName(license.license_name);
      setCategoryId(license.category_id);
      setVendor(license.vendor);
      setLicenseType(license.license_type);
      setExpiryMode(license.expiry_mode);
      setKeyMode(license.key_mode);
      setLicenseKey(license.license_key || "");
      setTotalSeats(String(license.total_seats));
      setValidityDays(
        license.validity_days ? String(license.validity_days) : ""
      );
      setPurchaseCost(String(license.purchase_cost ?? 0));
      setStartDate(toInputDate(license.start_date));
      setExpiryDate(toInputDate(license.expiry_date));
      setStatus(license.status);
      setNotes(license.notes || "");
    } else {
      setLicenseName("");
      setCategoryId(swCategories[0]?.id || "");
      setVendor("");
      setLicenseType("SUBSCRIPTION");
      setExpiryMode("CONTRACT_DATE");
      setKeyMode("IDENTITY_BASED");
      setLicenseKey("");
      setTotalSeats("10");
      setValidityDays("365");
      setPurchaseCost("0");
      setStartDate(new Date().toISOString().slice(0, 10));
      setExpiryDate("");
      setStatus("ACTIVE");
      setNotes("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, license]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: license
        ? "Save changes to this license?"
        : "Add new software license?",
      text: `${licenseName.trim()} (${vendor.trim()})`,
      confirmText: license ? "Save Changes" : "Save License",
      variant: "primary",
    });
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    try {
      const payload = {
        license_name: licenseName,
        category_id: categoryId,
        vendor,
        license_type: licenseType,
        expiry_mode: expiryMode,
        key_mode: keyMode,
        license_key: licenseKey || null,
        total_seats: Number(totalSeats) || 0,
        validity_days: validityDays ? Number(validityDays) : null,
        purchase_cost: Number(purchaseCost) || 0,
        start_date: startDate || null,
        expiry_date: expiryDate || null,
        status,
        notes: notes || null,
      };
      const res = await fetch(
        license ? `/api/licenses/${license.id}` : "/api/licenses",
        {
          method: license ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save license");
      onSaved();
      onClose();
      await showSuccess(
        license ? "License updated successfully" : "License added successfully"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Save Failed", msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={license ? `Edit: ${license.license_name}` : "Add Software License"}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              License Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={licenseName}
              onChange={(e) => setLicenseName(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Software product and plan/edition name
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Vendor <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Publisher or supplier company name
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Category <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="input-dark"
            >
              {swCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              License Type <span className="text-rose-500">*</span>
            </label>
            <select
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value as LicenseType)}
              className="input-dark"
            >
              <option value="SUBSCRIPTION">Subscription</option>
              <option value="PERPETUAL">Perpetual</option>
              <option value="OEM">OEM (Hardware-Bound)</option>
              <option value="OPEN_SOURCE">Open Source</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              OEM requires binding to a hardware device
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Status <span className="text-rose-500">*</span>
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as LicenseStatus)}
              className="input-dark"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="REVOKED">REVOKED</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              REVOKED requires 0 assigned seats
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Expiry Mode
            </label>
            <select
              value={expiryMode}
              onChange={(e) => setExpiryMode(e.target.value as ExpiryMode)}
              className="input-dark"
            >
              <option value="CONTRACT_DATE">Contract Date</option>
              <option value="FIRST_ACTIVATION">
                First Activation (from checkout)
              </option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              Fixed contract date or countdown from first checkout
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Key Mode
            </label>
            <select
              value={keyMode}
              onChange={(e) => setKeyMode(e.target.value as KeyMode)}
              className="input-dark"
            >
              <option value="IDENTITY_BASED">Identity-based (SSO)</option>
              <option value="VOLUME_KEY">Volume Key</option>
              <option value="INDIVIDUAL_KEYS">Individual Keys</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              SSO (no key), shared Volume Key, or 1 key per seat
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Total Seats <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              required
              min={license ? license.assigned_seats : 0}
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              {license
                ? `Whole number ≥ ${license.assigned_seats} (currently assigned)`
                : "Whole number ≥ 0"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Validity (Days)
            </label>
            <input
              type="number"
              min="1"
              value={validityDays}
              onChange={(e) => setValidityDays(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Whole number ≥ 1 (for First Activation)
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cost (THB)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={purchaseCost}
              onChange={(e) => setPurchaseCost(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Number ≥ 0 (up to 2 decimals)
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Optional · Contract start date
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Expiry Date
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Optional · Triggers 30 / 15 / 7-day alerts
            </p>
          </div>
        </div>

        {keyMode === "INDIVIDUAL_KEYS" ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-700">
                License Keys Pool (1 key per line)
              </label>
              <div className="flex items-center gap-2">
                {(() => {
                  const uniqueKeys = parseLicenseKeys(licenseKey);
                  const rawCount = licenseKey
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter(Boolean).length;
                  return (
                    <>
                      <span className="text-[11px] text-sky-700 font-medium tabular-nums">
                        Found {uniqueKeys.length} unique keys
                      </span>
                      {rawCount > uniqueKeys.length && (
                        <span className="text-[11px] text-amber-800">
                          ({rawCount - uniqueKeys.length} duplicate lines will be removed automatically)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setTotalSeats(String(uniqueKeys.length))}
                        disabled={
                          uniqueKeys.length === 0 ||
                          (license ? uniqueKeys.length < license.assigned_seats : false)
                        }
                        className="rounded-lg border border-sky-200/80 bg-sky-50/85 backdrop-blur-sm px-2.5 py-0.5 text-[11px] font-medium text-sky-800 hover:bg-sky-100/90 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                      >
                        Set Total Seats = {uniqueKeys.length}
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
            <textarea
              rows={5}
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              className="input-dark font-mono text-xs"
            />
            <p className="text-[11px] text-slate-500">
              Enter 1 unique key per line · Blank and duplicate lines are removed automatically
            </p>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {keyMode === "VOLUME_KEY"
                ? "Volume License Key"
                : "License Key (not required for Identity-based / SSO)"}
            </label>
            <input
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              className="input-dark font-mono"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              {keyMode === "VOLUME_KEY"
                ? "Single shared key used across all assigned seats"
                : "Optional · Leave blank for SSO / account-based licenses"}
            </p>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-dark"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/60">
          <span className="text-xs text-slate-600">
            <span className="text-rose-500">*</span> Required fields
          </span>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
