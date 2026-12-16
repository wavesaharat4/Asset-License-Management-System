"use client";

import { useEffect, useState } from "react";
import type {
  HardwareAssetRecord,
  SoftwareLicenseRecord,
  UserRecord,
} from "@/types/itam";
import { computeAvailableKeys, parseLicenseKeys } from "@/lib/license-keys";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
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
  const isIndividualKeys = license.key_mode === "INDIVIDUAL_KEYS";
  const available = license.total_seats - license.assigned_seats;
  const activeUserIds = new Set(license.active_user_ids || []);
  const activeHardwareIds = new Set(license.active_hardware_ids || []);
  const poolKeys = parseLicenseKeys(license.license_key);
  const availableKeys =
    license.available_keys ??
    computeAvailableKeys(license.key_mode, license.license_key, license.used_keys);
  const noKeysAvailable =
    isIndividualKeys && poolKeys.length > 0 && availableKeys.length === 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!license) return;
    const confirmed = await confirmAction({
      title: "Confirm software license checkout?",
      text: `${license.license_name}${seatKey ? ` · Key: ${seatKey}` : ""}`,
      confirmText: "Confirm Checkout",
      variant: "primary",
    });
    if (!confirmed) return;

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
      await showSuccess("Software license checked out");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Checkout Failed", msg);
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
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {isOem && (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 backdrop-blur-sm px-3 py-2 text-xs text-amber-900">
            OEM Rule: Must be bound to a hardware asset permanently and cannot be transferred across devices.
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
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
              .map((u) => {
                const alreadyHeld = !isOem && activeUserIds.has(u.id);
                return (
                  <option key={u.id} value={u.id} disabled={alreadyHeld}>
                    {u.employee_code} · {u.full_name}
                    {alreadyHeld ? " (Already assigned)" : ""}
                  </option>
                );
              })}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">
            Select an employee or hardware device (at least one required) · Active employees only
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Bind to Hardware {isOem && <span className="text-rose-500">*</span>}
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
              .map((h) => {
                const alreadyBound = activeHardwareIds.has(h.id);
                return (
                  <option key={h.id} value={h.id} disabled={alreadyBound}>
                    {h.asset_tag} · {h.name}
                    {alreadyBound ? " (Already bound)" : ""}
                  </option>
                );
              })}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">
            {isOem
              ? "Required for OEM · Permanently bound to this device"
              : "Optional · Devices already bound to this license are disabled"}
          </p>
        </div>

        {license.key_mode !== "IDENTITY_BASED" && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              License Key {isIndividualKeys && <span className="text-rose-500">*</span>}
            </label>
            {isIndividualKeys && poolKeys.length > 0 ? (
              noKeysAvailable ? (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 backdrop-blur-sm px-3 py-2 text-xs text-amber-900">
                  All keys in pool are currently in use (0/{poolKeys.length} available)
                </div>
              ) : (
                <select
                  required
                  value={seatKey}
                  onChange={(e) => setSeatKey(e.target.value)}
                  className="input-dark font-mono"
                >
                  <option value="">
                    -- Select License Key ({availableKeys.length} available) --
                  </option>
                  {availableKeys.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              )
            ) : (
              <input
                type="text"
                required={isIndividualKeys}
                value={seatKey}
                onChange={(e) => setSeatKey(e.target.value)}
                className="input-dark font-mono"
              />
            )}
            <p className="mt-1 text-[11px] text-slate-500">
              {isIndividualKeys
                ? "Required · Must be an unused unique key for this seat"
                : "Optional · Defaults to the shared Volume Key if left blank"}
            </p>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-dark"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Optional · Ticket number or assignment remarks
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/60">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || noKeysAvailable}
            className="btn-primary"
          >
            {saving ? "Processing..." : "Confirm Check-out"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
