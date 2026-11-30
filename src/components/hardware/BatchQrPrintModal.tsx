"use client";

import { QRCodeSVG } from "qrcode.react";
import { Printer } from "lucide-react";
import type { HardwareAssetRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { getHardwareQrUrl } from "@/components/hardware/QrStickerModal";

interface BatchQrPrintModalProps {
  open: boolean;
  onClose: () => void;
  assets: HardwareAssetRecord[];
}

export function BatchQrPrintModal({
  open,
  onClose,
  assets,
}: BatchQrPrintModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`A4 QR Sticker Sheet (${assets.length} items)`}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-4">
        <div className="no-print flex items-center justify-between rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-4 py-2.5 text-xs text-indigo-100">
          <span>
            Selected <strong>{assets.length}</strong> stickers (แนะนำตั้งค่ากระดาษ A4 ก่อนพิมพ์)
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary px-3.5 py-1.5 text-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            Print A4
          </button>
        </div>

        <div className="qr-batch-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="qr-sticker-card rounded-xl border border-slate-300 bg-white p-3 text-center flex flex-col items-center"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                BMSP ITAM · BANGKOK MSP
              </div>
              <div className="my-2">
                <QRCodeSVG
                  value={getHardwareQrUrl(asset.id)}
                  size={150}
                  level="H"
                  includeMargin={true}
                />
              </div>
              <div className="text-sm font-extrabold font-mono text-slate-900">
                {asset.asset_tag}
              </div>
              <div className="text-[11px] font-medium text-slate-700 line-clamp-1">
                {asset.name}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                S/N: {asset.serial_number}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
