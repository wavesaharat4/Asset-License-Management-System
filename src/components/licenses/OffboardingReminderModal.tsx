"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { SoftwareLicenseRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";

interface OffboardingReminderModalProps {
  open: boolean;
  onClose: () => void;
  license?: SoftwareLicenseRecord | null;
  licenses?: SoftwareLicenseRecord[];
}

export function OffboardingReminderModal({
  open,
  onClose,
  license,
  licenses,
}: OffboardingReminderModalProps) {
  const list =
    licenses && licenses.length > 0 ? licenses : license ? [license] : [];

  if (list.length === 0) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Post-Check-in Governance Reminder"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/80 backdrop-blur-sm p-4">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-2.5 flex-1">
            <div className="font-semibold text-sm text-amber-900">
              Checked in ({list.length}) — remember to revoke access in the Vendor Console
            </div>
            <div className="space-y-2">
              {list.map((item) => {
                const isIdentity = item.key_mode === "IDENTITY_BASED";
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-amber-200/70 bg-white/75 backdrop-blur-sm p-3 space-y-1 text-slate-700"
                  >
                    <p className="font-semibold text-slate-900">
                      {item.license_name} ({item.vendor})
                    </p>
                    {isIdentity ? (
                      <p>
                        Please open the{" "}
                        <strong className="text-amber-800">
                          Vendor Admin Console
                        </strong>{" "}
                        and Unassign / Revoke User Session to prevent duplicate billing.
                      </p>
                    ) : (
                      <p>
                        Please{" "}
                        <strong className="text-amber-800">
                          deactivate the license key or uninstall the software
                        </strong>{" "}
                        from the previous device before reassigning it.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary">
            <CheckCircle2 className="h-4 w-4" />
            Acknowledge
          </button>
        </div>
      </div>
    </Modal>
  );
}
