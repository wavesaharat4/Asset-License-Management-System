"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import type {
  CategoryRecord,
  HardwareAssetRecord,
  HardwareLifecycleStatus,
  UserRecord,
} from "@/types/itam";
import { formatTHB, toInputDate } from "@/lib/utils";
import { calculateDepreciation } from "@/lib/depreciation";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Modal } from "@/components/ui/Modal";
import { JsonbSpecEditor } from "@/components/hardware/JsonbSpecEditor";

interface HardwareFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  asset: HardwareAssetRecord | null;
  categories: CategoryRecord[];
  users: UserRecord[];
  assetType?: "HARDWARE" | "OFFICE_ASSET";
}

export function HardwareFormModal({
  open,
  onClose,
  onSaved,
  asset,
  categories,
  users,
  assetType,
}: HardwareFormModalProps) {
  const effectiveType: "HARDWARE" | "OFFICE_ASSET" =
    assetType ??
    (asset?.category_type === "OFFICE_ASSET" ? "OFFICE_ASSET" : "HARDWARE");
  const isOfficeAsset = effectiveType === "OFFICE_ASSET";
  const hwCategories = categories.filter((c) => c.type === effectiveType);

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
  const [usefulLifeYears, setUsefulLifeYears] = useState("3");
  const [salvageValue, setSalvageValue] = useState("1");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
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
      setSerialNumber(asset.serial_number || "");
      setLifecycleStatus(asset.lifecycle_status);
      setLocation(asset.location);
      setAssignedToUserId(asset.assigned_to_user_id || "");
      setPurchaseDate(toInputDate(asset.purchase_date));
      setPurchaseCost(String(asset.purchase_cost ?? 0));
      setUsefulLifeYears(
        String(asset.useful_life_years ?? (isOfficeAsset ? 5 : 3))
      );
      setSalvageValue(String(asset.salvage_value ?? 1));
      setWarrantyExpiryDate(toInputDate(asset.warranty_expiry_date));
      setImageUrl(asset.image_url || "");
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
      setLocation(
        isOfficeAsset
          ? "Bangkok HQ - Office Floor"
          : "Bangkok HQ - IT Asset Vault"
      );
      setAssignedToUserId("");
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setPurchaseCost("0");
      setUsefulLifeYears(isOfficeAsset ? "5" : "3");
      setSalvageValue("1");
      setWarrantyExpiryDate("");
      setImageUrl("");
      setNotes("");
      const templateKeys = Array.isArray(firstCat?.spec_template)
        ? firstCat.spec_template
        : [];
      setSpecs(templateKeys.map((k) => ({ key: k, value: "" })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, asset]);

  // Populate default category once categories finish loading asynchronously
  useEffect(() => {
    if (!open || asset || categoryId || hwCategories.length === 0) return;
    const firstCat = hwCategories[0];
    setCategoryId(firstCat.id);
    if (specs.length === 0 && Array.isArray(firstCat.spec_template)) {
      setSpecs(firstCat.spec_template.map((k) => ({ key: k, value: "" })));
    }
  }, [open, asset, categoryId, hwCategories, specs.length]);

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

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/hardware/upload-image", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload image");
      setImageUrl(data.imageUrl);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload image";
      setError(msg);
      await showError("Image Upload Failed", msg);
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  }

  function handleStatusChange(next: HardwareLifecycleStatus) {
    setLifecycleStatus(next);
    if (next === "IN_STOCK" || next === "RETIRED") {
      setAssignedToUserId("");
    }
  }

  function handleHolderChange(nextUserId: string) {
    setAssignedToUserId(nextUserId);
    if (nextUserId && lifecycleStatus === "IN_STOCK") {
      setLifecycleStatus("IN_USE");
    } else if (!nextUserId && lifecycleStatus === "IN_USE") {
      setLifecycleStatus("IN_STOCK");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: asset
        ? isOfficeAsset
          ? "Save changes to this office asset?"
          : "Save changes to this hardware asset?"
        : isOfficeAsset
          ? "Add new office asset?"
          : "Add new hardware asset?",
      text: `${assetTag.trim()} · ${name.trim()}`,
      confirmText: asset ? "Save Changes" : "Save Asset",
      variant: "primary",
    });
    if (!confirmed) return;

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
        serial_number: serialNumber.trim() || null,
        specifications: specRecord,
        lifecycle_status: lifecycleStatus,
        location,
        assigned_to_user_id: assignedToUserId || null,
        purchase_date: purchaseDate,
        purchase_cost: Number(purchaseCost) || 0,
        useful_life_years: Math.max(1, Number(usefulLifeYears) || (isOfficeAsset ? 5 : 3)),
        salvage_value: Math.max(0, Number(salvageValue) || 0),
        warranty_expiry_date: warrantyExpiryDate || null,
        image_url: imageUrl.trim() || null,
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
      if (!res.ok) throw new Error(data.error || "Failed to save asset");
      onSaved();
      onClose();
      await showSuccess(
        asset
          ? isOfficeAsset
            ? "Office asset updated"
            : "Hardware asset updated"
          : isOfficeAsset
            ? "Office asset added"
            : "Hardware asset added"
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
      title={
        asset
          ? `${isOfficeAsset ? "Edit Office Asset" : "Edit Hardware"}: ${asset.asset_tag}`
          : isOfficeAsset
            ? "Add Office Asset"
            : "Add Hardware"
      }
      subtitle={
        asset
          ? isOfficeAsset
            ? "Update office asset details, dimensions, materials, and location"
            : "Update hardware details, specifications, and warranty"
          : isOfficeAsset
            ? "Register a new desk, cabinet, chair, or office furniture item"
            : "Register a new hardware device into the inventory"
      }
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Section 1: Basic Info & Photo */}
        <div className="surface-subtle p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Basic Information &amp; Photo
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-3">
            <div className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-[#f6f8fa] flex items-center justify-center">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Asset preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImagePlus className="h-6 w-6 text-slate-300" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{uploadingImage ? "Uploading..." : "Upload Photo"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    disabled={uploadingImage}
                    className="sr-only"
                  />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="btn-danger px-2.5 py-1.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Supports .jpg, .png, .webp up to 8 MB (defaults to category photo if left blank)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Asset Tag <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                className="input-dark font-mono"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Unique code · Cannot duplicate existing assets
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Asset Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-dark"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {isOfficeAsset
                  ? "Furniture or office item name and size/model"
                  : "Device brand, model, or descriptive name"}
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
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="input-dark"
              >
                {hwCategories.length === 0 ? (
                  <option value="">Loading categories...</option>
                ) : (
                  hwCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Loads default spec fields for this category
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Serial Number{" "}
                {!isOfficeAsset && <span className="text-rose-500">*</span>}
              </label>
              <input
                type="text"
                required={!isOfficeAsset}
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="input-dark font-mono"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {isOfficeAsset
                  ? "Optional · Must be unique if entered"
                  : "Required (min 2 chars) · Must be unique"}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status <span className="text-rose-500">*</span>
              </label>
              <select
                value={lifecycleStatus}
                onChange={(e) =>
                  handleStatusChange(e.target.value as HardwareLifecycleStatus)
                }
                className="input-dark"
              >
                <option value="IN_STOCK">In Stock</option>
                <option value="IN_USE">In Use</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="RETIRED">Retired</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                In Stock / Retired automatically clears Assigned Holder
              </p>
            </div>
          </div>
        </div>

        {/* Section 2: Location & Assignment */}
        <div className="surface-subtle p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Location &amp; Assignment
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="input-dark"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Building, floor, room, or storage area
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Holder
              </label>
              <select
                value={assignedToUserId}
                onChange={(e) => handleHolderChange(e.target.value)}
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
              <p className="mt-1 text-[11px] text-slate-500">
                Optional · Active employees only · Auto-syncs with Status
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Purchase, Warranty & Depreciation */}
        <div className="surface-subtle p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Purchase, Warranty &amp; Depreciation
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purchase Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="input-dark"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Acquisition date (used for depreciation)
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purchase Cost (THB)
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
                Number ≥ 0 (up to 2 decimal places)
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Warranty Expiry
              </label>
              <input
                type="date"
                value={warrantyExpiryDate}
                onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                className="input-dark"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Optional · Triggers 30 / 15 / 7-day alerts
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Useful Life (Years)
              </label>
              <input
                type="number"
                min="1"
                max="50"
                step="1"
                value={usefulLifeYears}
                onChange={(e) => setUsefulLifeYears(e.target.value)}
                className="input-dark"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Whole number 1–50 years (default: {isOfficeAsset ? "5" : "3"} yrs)
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Salvage Value (THB)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={salvageValue}
                onChange={(e) => setSalvageValue(e.target.value)}
                className="input-dark"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Residual value ≥ 0 at end of useful life (default: ฿1)
              </p>
            </div>
          </div>

          {Number(purchaseCost) > 0 && (() => {
            const preview = calculateDepreciation({
              purchaseCost,
              purchaseDate,
              usefulLifeYears: Number(usefulLifeYears) || 3,
              salvageValue: Number(salvageValue) || 0,
            });
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs text-slate-700">
                <span>
                  Straight-Line:{" "}
                  <strong className="font-semibold text-blue-700 tabular-nums">
                    {formatTHB(preview.annualDepreciation)} / yr
                  </strong>{" "}
                  ({formatTHB(preview.monthlyDepreciation)} / mo)
                </span>
                <span>
                  Current NBV:{" "}
                  <strong className="font-semibold text-slate-900 tabular-nums">
                    {formatTHB(preview.netBookValue)}
                  </strong>
                </span>
              </div>
            );
          })()}
        </div>

        {/* Section 4: Specifications & Notes */}
        <div className="surface-subtle p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Specifications &amp; Notes
          </div>

          <JsonbSpecEditor specs={specs} onChange={setSpecs} />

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
            <p className="mt-1 text-[11px] text-slate-500">
              Optional · Additional remarks or condition notes
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/60">
          <span className="text-xs text-slate-500">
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
