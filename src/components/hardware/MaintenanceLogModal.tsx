"use client";

import { useEffect, useState } from "react";
import type {
  HardwareActionType,
  HardwareAssetRecord,
  HardwareLifecycleStatus,
  UserRecord,
} from "@/types/itam";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Modal } from "@/components/ui/Modal";
import { StatusPill } from "@/components/ui/StatusPill";

interface MaintenanceLogModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  asset: HardwareAssetRecord | null;
  users: UserRecord[];
}

type MaintenanceAction = "REPAIR_SENT" | "REPAIR_COMPLETED";

export function MaintenanceLogModal({
  open,
  onClose,
  onSaved,
  asset,
}: MaintenanceLogModalProps) {
  const [actionType, setActionType] =
    useState<MaintenanceAction>("REPAIR_SENT");
  const [repairVendor, setRepairVendor] = useState("");
  const [repairCost, setRepairCost] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !asset) return;
    setError(null);
    const defaultAction: MaintenanceAction =
      asset.lifecycle_status === "MAINTENANCE"
        ? "REPAIR_COMPLETED"
        : "REPAIR_SENT";
    setActionType(defaultAction);
    setRepairVendor("");
    setRepairCost("");
    setNotes("");
  }, [open, asset]);

  if (!asset) return null;

  const targetStatus: HardwareLifecycleStatus =
    actionType === "REPAIR_SENT"
      ? "MAINTENANCE"
      : asset.assigned_to_user_id
        ? "IN_USE"
        : "IN_STOCK";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!asset) return;
    const confirmed = await confirmAction({
      title:
        actionType === "REPAIR_SENT"
          ? "Send this asset to maintenance?"
          : "Mark maintenance as completed?",
      text: `${asset.asset_tag} → ${targetStatus}`,
      confirmText: "Confirm Save",
      variant: "primary",
    });
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    try {
      const payload: {
        action_type: HardwareActionType;
        new_status: HardwareLifecycleStatus;
        holder_user_id: string | null;
        repair_vendor: string | null;
        repair_cost: number | null;
        notes: string;
      } = {
        action_type: actionType,
        new_status: targetStatus,
        holder_user_id: asset.assigned_to_user_id || null,
        repair_vendor: repairVendor || null,
        repair_cost: repairCost ? Number(repairCost) : null,
        notes,
      };

      const res = await fetch(`/api/hardware/${asset.id}/logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to log maintenance");
      onSaved();
      onClose();
      await showSuccess("Maintenance log saved");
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
      title={`Maintenance: ${asset.asset_tag}`}
      subtitle={asset.name}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="surface-subtle p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Maintenance Action <span className="text-rose-500">*</span>
              </label>
              <select
                value={actionType}
                onChange={(e) =>
                  setActionType(e.target.value as MaintenanceAction)
                }
                className="input-dark"
              >
                <option value="REPAIR_SENT">Send to Repair</option>
                <option value="REPAIR_COMPLETED">Repair Completed</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Choose whether sending out or closing a repair
              </p>
            </div>
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Resulting Status
              </span>
              <div className="flex h-[38px] items-center rounded-xl border border-slate-200 bg-white px-3">
                <StatusPill status={targetStatus} />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Asset status will update automatically on save
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-4">
          <div>
            <label className="block text-xs font-medium text-amber-900 mb-1">
              Repair Vendor
            </label>
            <input
              type="text"
              value={repairVendor}
              onChange={(e) => setRepairVendor(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-amber-800/80">
              Optional · Service center or vendor name
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-amber-900 mb-1">
              Repair Cost (THB)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={repairCost}
              onChange={(e) => setRepairCost(e.target.value)}
              className="input-dark"
            />
            <p className="mt-1 text-[11px] text-amber-800/80">
              Optional · Number ≥ 0 (up to 2 decimal places)
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Notes <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-dark"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Required · Enter issue details, vendor ticket number, or resolution
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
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
