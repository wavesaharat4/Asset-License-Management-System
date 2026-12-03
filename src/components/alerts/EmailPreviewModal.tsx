"use client";

import type { AlertLogRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";

interface EmailPreviewModalProps {
  open: boolean;
  onClose: () => void;
  log: AlertLogRecord | null;
}

export function EmailPreviewModal({
  open,
  onClose,
  log,
}: EmailPreviewModalProps) {
  if (!log) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={log.target_name}
      subtitle={`To: ${log.recipient_email} · ${log.threshold_days} days prior`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant={log.status === "SENT" ? "emerald" : "rose"}>
            {log.status}
          </Badge>
          {log.is_mock && <Badge variant="amber">Mock</Badge>}
          {log.error_message && (
            <span className="text-rose-700 font-medium">
              {log.error_message}
            </span>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/80 overflow-hidden bg-white shadow-sm">
          <iframe
            title="Email Preview"
            srcDoc={log.email_html || "<p>No HTML content</p>"}
            sandbox=""
            className="w-full h-[460px] bg-white"
          />
        </div>
      </div>
    </Modal>
  );
}
