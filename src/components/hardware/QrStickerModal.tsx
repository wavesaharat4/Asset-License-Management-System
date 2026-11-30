"use client";

import { QRCodeSVG } from "qrcode.react";
import { Printer } from "lucide-react";
import type { HardwareAssetRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";

interface QrStickerModalProps {
  open: boolean;
  onClose: () => void;
  asset: HardwareAssetRecord | null;
}

export function getHardwareQrUrl(id: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}/hardware/${id}`;
}

export function QrStickerModal({ open, onClose, asset }: QrStickerModalProps) {
  if (!asset) return null;
  const qrUrl = getHardwareQrUrl(asset.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Asset QR Sticker"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="qr-sticker-card mx-auto w-full max-w-[300px] rounded-xl border-2 border-slate-300 bg-white p-4 text-center shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            BANGKOK MSP · IT ASSET
          </div>
          <div className="my-3 flex justify-center">
            <QRCodeSVG
              value={qrUrl}
              size={180}
              level="H"
              includeMargin={true}
            />
          </div>
          <div className="text-base font-extrabold font-mono text-slate-900">
            {asset.asset_tag}
          </div>
          <div className="text-xs font-semibold text-slate-700 truncate mt-0.5">
            {asset.name}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            S/N: {asset.serial_number}
          </div>
        </div>

        <div className="no-print surface-subtle p-2.5 text-[11px] font-mono text-slate-200 break-all">
          {qrUrl}
        </div>

        <div className="no-print flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button type="button" onClick={onClose} className="btn-secondary">
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary"
          >
            <Printer className="h-4 w-4" />
            Print Sticker
          </button>
        </div>
      </div>
    </Modal>
  );
}
