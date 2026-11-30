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
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100 space-y-2.5 flex-1">
            <div className="font-semibold text-sm text-amber-200">
              Checked in ({list.length}) — อย่าลืมถอดสิทธิ์ฝั่ง Vendor Console
            </div>
            <div className="space-y-2">
              {list.map((item) => {
                const isIdentity = item.key_mode === "IDENTITY_BASED";
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-700 bg-[#0f1628] p-2.5 space-y-1 text-slate-100"
                  >
                    <p className="font-semibold text-white">
                      {item.license_name} ({item.vendor})
                    </p>
                    {isIdentity ? (
                      <p>
                        กรุณาเข้า{" "}
                        <strong className="text-amber-200">
                          Vendor Admin Console
                        </strong>{" "}
                        แล้วกด Unassign / Revoke User Session เพื่อป้องกันการคิดค่าบริการซ้ำ
                      </p>
                    ) : (
                      <p>
                        กรุณาดำเนินการ{" "}
                        <strong className="text-amber-200">
                          Deactivate License Key หรือถอดการติดตั้ง
                        </strong>{" "}
                        จากเครื่องเดิมก่อนนำไปใช้งานต่อ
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
