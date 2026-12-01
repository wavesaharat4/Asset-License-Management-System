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

interface MaintenanceLogModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  asset: HardwareAssetRecord | null;
  users: UserRecord[];
}

export function MaintenanceLogModal({
  open,
  onClose,
  onSaved,
  asset,
  users,
}: MaintenanceLogModalProps) {
  const [actionType, setActionType] =
    useState<HardwareActionType>("REPAIR_SENT");
  const [newStatus, setNewStatus] =
    useState<HardwareLifecycleStatus>("MAINTENANCE");
  const [holderUserId, setHolderUserId] = useState("");
  const [repairVendor, setRepairVendor] = useState("");
  const [repairCost, setRepairCost] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !asset) return;
    setError(null);
    const defaultAction: HardwareActionType =
      asset.lifecycle_status === "MAINTENANCE"
        ? "REPAIR_COMPLETED"
        : "REPAIR_SENT";
    setActionType(defaultAction);
    setNewStatus(
      defaultAction === "REPAIR_SENT"
        ? "MAINTENANCE"
        : asset.assigned_to_user_id
          ? "IN_USE"
          : "IN_STOCK"
    );
    setHolderUserId(asset.assigned_to_user_id || "");
    setRepairVendor("");
    setRepairCost("");
    setNotes("");
  }, [open, asset]);

  function handleActionChange(nextAction: HardwareActionType) {
    setActionType(nextAction);
    if (nextAction === "REPAIR_SENT") {
      setNewStatus("MAINTENANCE");
    } else if (nextAction === "REPAIR_COMPLETED") {
      setNewStatus(holderUserId ? "IN_USE" : "IN_STOCK");
    } else if (nextAction === "ASSIGNED") {
      setNewStatus("IN_USE");
    } else if (nextAction === "RETURNED") {
      setNewStatus("IN_STOCK");
      setHolderUserId("");
    } else if (nextAction === "RETIRED") {
      setNewStatus("RETIRED");
      setHolderUserId("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!asset) return;
    const confirmed = await confirmAction({
      title: "ยืนยันการบันทึกสถานะ / การซ่อมบำรุง?",
      text: `${asset.asset_tag} → ${newStatus}`,
      confirmText: "ยืนยันบันทึก",
      variant: newStatus === "RETIRED" ? "danger" : "primary",
    });
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/hardware/${asset.id}/logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action_type: actionType,
          new_status: newStatus,
          holder_user_id: holderUserId || null,
          repair_vendor: repairVendor || null,
          repair_cost: repairCost ? Number(repairCost) : null,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to log action");
      onSaved();
      onClose();
      await showSuccess("บันทึกสถานะ / การซ่อมบำรุงสำเร็จ");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("บันทึกไม่สำเร็จ", msg);
    } finally {
      setSaving(false);
    }
  }

  if (!asset) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Update Status / Repair: ${asset.asset_tag}`}
      subtitle={asset.name}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="rounded-lg border border-[#1E293B] bg-[#0D1322]/60 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Action <span className="text-rose-400">*</span>
              </label>
              <select
                value={actionType}
                onChange={(e) =>
                  handleActionChange(e.target.value as HardwareActionType)
                }
                className="input-dark"
              >
                <option value="REPAIR_SENT">Send to Repair (ส่งซ่อม)</option>
                <option value="REPAIR_COMPLETED">
                  Repair Completed (ซ่อมเสร็จ)
                </option>
                <option value="ASSIGNED">Assign to User (ส่งมอบ)</option>
                <option value="RETURNED">Return to Stock (รับคืน)</option>
                <option value="STATUS_CHANGE">Status Change (เปลี่ยนสถานะ)</option>
                <option value="RETIRED">Retire (ปลดระวาง)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Target Status <span className="text-rose-400">*</span>
              </label>
              <select
                value={newStatus}
                onChange={(e) =>
                  setNewStatus(e.target.value as HardwareLifecycleStatus)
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

          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Holder
            </label>
            <select
              value={holderUserId}
              onChange={(e) => setHolderUserId(e.target.value)}
              className="input-dark"
            >
              <option value="">-- Unassigned --</option>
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

        {(actionType === "REPAIR_SENT" || actionType === "REPAIR_COMPLETED") && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
            <div>
              <label className="block text-xs font-medium text-amber-200 mb-1">
                Repair Vendor
              </label>
              <input
                type="text"
                value={repairVendor}
                onChange={(e) => setRepairVendor(e.target.value)}
                placeholder="Dell ProSupport"
                className="input-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-200 mb-1">
                Repair Cost (THB)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={repairCost}
                onChange={(e) => setRepairCost(e.target.value)}
                placeholder="0.00"
                className="input-dark"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-100 mb-1">
            Notes <span className="text-rose-400">*</span>
          </label>
          <textarea
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe issue or update (ระบุรายละเอียดการดำเนินการ)"
            className="input-dark"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1E293B]">
          <span className="text-xs text-slate-400">
            <span className="text-rose-400">*</span> จำเป็นต้องกรอก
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
