"use client";

import { useEffect, useState } from "react";
import type {
  CategoryRecord,
  HardwareAssetRecord,
  HardwareLifecycleStatus,
  UserRecord,
} from "@/types/itam";
import { toInputDate } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { JsonbSpecEditor } from "@/components/hardware/JsonbSpecEditor";

interface HardwareFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  asset: HardwareAssetRecord | null;
  categories: CategoryRecord[];
  users: UserRecord[];
}

export function HardwareFormModal({
  open,
  onClose,
  onSaved,
  asset,
  categories,
  users,
}: HardwareFormModalProps) {
  const hwCategories = categories.filter((c) => c.type === "HARDWARE");

  const [assetTag, setAssetTag] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [lifecycleStatus, setLifecycleStatus] =
    useState<HardwareLifecycleStatus>("IN_STOCK");
  const [location, setLocation] = useState("");
  const [assignedToUserId, setAssignedToUserId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [purchaseCost, setPurchaseCost] = useState("0");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (asset) {
      setAssetTag(asset.asset_tag);
      setName(asset.name);
      setCategoryId(asset.category_id);
      setSerialNumber(asset.serial_number);
      setLifecycleStatus(asset.lifecycle_status);
      setLocation(asset.location);
      setAssignedToUserId(asset.assigned_to_user_id || "");
      setPurchaseDate(toInputDate(asset.purchase_date));
      setPurchaseCost(String(asset.purchase_cost ?? 0));
      setWarrantyExpiryDate(toInputDate(asset.warranty_expiry_date));
      setNotes(asset.notes || "");
      const entries = Object.entries(asset.specifications || {}).map(
        ([key, value]) => ({ key, value: String(value ?? "") })
      );
      setSpecs(entries);
    } else {
      const firstCat = hwCategories[0];
      setAssetTag("");
      setName("");
      setCategoryId(firstCat?.id || "");
      setSerialNumber("");
      setLifecycleStatus("IN_STOCK");
      setLocation("Bangkok HQ - IT Asset Vault");
      setAssignedToUserId("");
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setPurchaseCost("0");
      setWarrantyExpiryDate("");
      setNotes("");
      const templateKeys = Array.isArray(firstCat?.spec_template)
        ? firstCat.spec_template
        : [];
      setSpecs(templateKeys.map((k) => ({ key: k, value: "" })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, asset]);

  function handleCategoryChange(nextCatId: string) {
    setCategoryId(nextCatId);
    const cat = hwCategories.find((c) => c.id === nextCatId);
    if (!cat || !Array.isArray(cat.spec_template)) return;

    setSpecs((prev) => {
      const existingMap = new Map(prev.map((p) => [p.key, p.value]));
      const merged: Array<{ key: string; value: string }> = [];
      for (const tKey of cat.spec_template) {
        merged.push({ key: tKey, value: existingMap.get(tKey) ?? "" });
        existingMap.delete(tKey);
      }
      for (const [k, v] of existingMap.entries()) {
        if (k.trim() || v.trim()) merged.push({ key: k, value: v });
      }
      return merged;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const specRecord: Record<string, string> = {};
    for (const item of specs) {
      const k = item.key.trim();
      if (k) specRecord[k] = item.value.trim();
    }

    try {
      const payload = {
        asset_tag: assetTag,
        name,
        category_id: categoryId,
        serial_number: serialNumber,
        specifications: specRecord,
        lifecycle_status: lifecycleStatus,
        location,
        assigned_to_user_id: assignedToUserId || null,
        purchase_date: purchaseDate,
        purchase_cost: Number(purchaseCost) || 0,
        warranty_expiry_date: warrantyExpiryDate || null,
        notes: notes || null,
      };

      const res = await fetch(
        asset ? `/api/hardware/${asset.id}` : "/api/hardware",
        {
          method: asset ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save hardware");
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
      title={asset ? `Edit Hardware: ${asset.asset_tag}` : "Add Hardware"}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Asset Tag *
            </label>
            <input
              type="text"
              required
              value={assetTag}
              onChange={(e) => setAssetTag(e.target.value)}
              placeholder="BMSP-NB-010"
              className="input-dark font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Asset Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Lenovo ThinkPad T14 Gen 5"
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
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="input-dark"
            >
              {hwCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Serial Number *
            </label>
            <input
              type="text"
              required
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              className="input-dark font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Status *
            </label>
            <select
              value={lifecycleStatus}
              onChange={(e) =>
                setLifecycleStatus(e.target.value as HardwareLifecycleStatus)
              }
              className="input-dark"
            >
              <option value="IN_STOCK">In Stock (พร้อมใช้)</option>
              <option value="IN_USE">In Use (ใช้งานอยู่)</option>
              <option value="MAINTENANCE">Maintenance (ส่งซ่อม)</option>
              <option value="RETIRED">Retired (ปลดระวาง)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Location *
            </label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="input-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Assigned Holder (ผู้ถือครอง)
            </label>
            <select
              value={assignedToUserId}
              onChange={(e) => setAssignedToUserId(e.target.value)}
              className="input-dark"
            >
              <option value="">-- Unassigned (In Stock) --</option>
              {users
                .filter((u) => u.is_active)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.employee_code} · {u.full_name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Purchase Date *
            </label>
            <input
              type="date"
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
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
              Warranty Expiry
            </label>
            <input
              type="date"
              value={warrantyExpiryDate}
              onChange={(e) => setWarrantyExpiryDate(e.target.value)}
              className="input-dark"
            />
          </div>
        </div>

        <JsonbSpecEditor specs={specs} onChange={setSpecs} />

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
