"use client";

import { useState } from "react";
import type { LicenseAssignmentRecord, SoftwareLicenseRecord } from "@/types/itam";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Modal } from "@/components/ui/Modal";

interface CheckinModalProps {
  open: boolean;
  onClose: () => void;
  onCheckedIn: (license: SoftwareLicenseRecord) => void;
  license: SoftwareLicenseRecord | null;
  assignment: LicenseAssignmentRecord | null;
}

export function CheckinModal({
  open,
  onClose,
  onCheckedIn,
  license,
  assignment,
}: CheckinModalProps) {
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!license || !assignment) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!license || !assignment) return;
    const confirmed = await confirmAction({
      title: "Confirm software license check-in?",
      text: `${license.license_name} from ${assignment.user_name || "-"}`,
      confirmText: "Confirm Check-in",
      variant: "warning",
    });
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/licenses/${license.id}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignment_id: assignment.id,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check-in failed");
      setNotes("");
      onClose();
      onCheckedIn(data.license || license);
      await showSuccess("Software license checked in");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Check-in Failed", msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Check-in: ${license.license_name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="surface-subtle p-3.5 text-xs space-y-1 text-slate-700">
          <div>
            <span className="text-slate-600">Holder:</span>{" "}
            <strong className="text-slate-900">{assignment.user_name || "-"}</strong>
          </div>
          {assignment.hardware_asset_tag && (
            <div>
              <span className="text-slate-600">Device:</span>{" "}
              <span className="font-mono text-sky-700">
                {assignment.hardware_asset_tag} ({assignment.hardware_name})
              </span>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Reason / Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-dark"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Optional · Reason for returning this seat (returns seat &amp; key to available pool)
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/60">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-danger">
            {saving ? "Processing..." : "Confirm Check-in"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
