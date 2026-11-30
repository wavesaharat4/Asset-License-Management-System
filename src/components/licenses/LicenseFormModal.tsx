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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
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
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              License Name *
            </label>
            <input
              type="text"
              required
              value={licenseName}
              onChange={(e) => setLicenseName(e.target.value)}
              placeholder="Microsoft 365 Business Premium"
              className="input-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Vendor *
            </label>
            <input
              type="text"
              required
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Microsoft"
              className="input-dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Category *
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
            <label className="block text-xs font-medium text-slate-100 mb-1">
              License Type *
            </label>
            <select
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value as LicenseType)}
              className="input-dark"
            >
              <option value="SUBSCRIPTION">Subscription</option>
              <option value="PERPETUAL">Perpetual</option>
              <option value="OEM">OEM (ผูกติดเครื่องถาวร)</option>
              <option value="OPEN_SOURCE">Open Source</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Status *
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
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Expiry Mode
            </label>
            <select
              value={expiryMode}
              onChange={(e) => setExpiryMode(e.target.value as ExpiryMode)}
              className="input-dark"
            >
              <option value="CONTRACT_DATE">Contract Date (ตามสัญญา)</option>
              <option value="FIRST_ACTIVATION">
                First Activation (นับจากวันเบิก)
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Total Seats *
            </label>
            <input
              type="number"
              required
              min={license ? license.assigned_seats : 0}
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              className="input-dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Validity (Days)
            </label>
            <input
              type="number"
              min="1"
              value={validityDays}
              onChange={(e) => setValidityDays(e.target.value)}
              placeholder="365"
              className="input-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Expiry Date
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="input-dark"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-100 mb-1">
            License Key
          </label>
          <input
            type="text"
            value={licenseKey}
            onChange={(e) => setLicenseKey(e.target.value)}
            className="input-dark font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-100 mb-1">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-dark"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
