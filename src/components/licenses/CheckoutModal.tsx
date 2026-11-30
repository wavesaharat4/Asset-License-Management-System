"use client";

import { useEffect, useState } from "react";
import type {
  HardwareAssetRecord,
  SoftwareLicenseRecord,
  UserRecord,
} from "@/types/itam";
import { Modal } from "@/components/ui/Modal";

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  license: SoftwareLicenseRecord | null;
  users: UserRecord[];
  hardwareList: HardwareAssetRecord[];
}

export function CheckoutModal({
  open,
  onClose,
  onSuccess,
  license,
  users,
  hardwareList,
}: CheckoutModalProps) {
  const [userId, setUserId] = useState("");
  const [hardwareId, setHardwareId] = useState("");
  const [seatKey, setSeatKey] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !license) return;
    setError(null);
    setUserId("");
    setHardwareId("");
    setSeatKey(
      license.key_mode === "VOLUME_KEY" && license.license_key
        ? license.license_key
        : ""
    );
    setNotes("");
  }, [open, license]);

  if (!license) return null;

  const isOem = license.license_type === "OEM";
  const available = license.total_seats - license.assigned_seats;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!license) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/licenses/${license.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId || null,
          hardware_id: hardwareId || null,
          assigned_seat_key: seatKey || null,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check-out failed");
      onSuccess();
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
      title={`Check-out: ${license.license_name}`}
      subtitle={`Available ${available}/${license.total_seats} seats`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {isOem && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            OEM Rule: Must be bound to a hardware asset (ผูกติดเครื่องถาวร ไม่สามารถย้ายข้ามเครื่องได้)
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-100 mb-1">
            Employee
          </label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="input-dark"
          >
            <option value="">-- Select Employee --</option>
            {users
              .filter((u) => u.is_active)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.employee_code} · {u.full_name}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-100 mb-1">
            Bind to Hardware {isOem ? "*" : ""}
          </label>
          <select
            required={isOem}
            value={hardwareId}
            onChange={(e) => setHardwareId(e.target.value)}
            className="input-dark"
          >
            <option value="">-- Select Hardware --</option>
            {hardwareList
              .filter((h) => !h.is_deleted)
              .map((h) => (
                <option key={h.id} value={h.id}>
                  {h.asset_tag} · {h.name}
                </option>
              ))}
          </select>
        </div>

        {license.key_mode !== "IDENTITY_BASED" && (
          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              License Key
            </label>
            <input
              type="text"
              value={seatKey}
              onChange={(e) => setSeatKey(e.target.value)}
              placeholder="XXXXX-XXXXX-XXXXX"
              className="input-dark font-mono"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-100 mb-1">
            Notes
          </label>
          <input
            type="text"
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
            {saving ? "Processing..." : "Confirm Check-out"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
