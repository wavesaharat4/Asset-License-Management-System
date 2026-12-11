"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Download, Printer } from "lucide-react";
import type { HardwareAssetRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { downloadQrStickerPng } from "@/lib/qr-export";

interface QrStickerModalProps {
  open: boolean;
  onClose: () => void;
  asset: HardwareAssetRecord | null;
}

const SIZE_PRESETS_CM = [
  { label: "S", cm: 3 },
  { label: "M", cm: 4.5 },
  { label: "L", cm: 6 },
  { label: "XL", cm: 8 },
];

const MIN_QR_CM = 2;
const MAX_QR_CM = 10;

function clampCm(val: number): number {
  if (Number.isNaN(val)) return MIN_QR_CM;
  const rounded = Math.round(val * 10) / 10;
  return Math.max(MIN_QR_CM, Math.min(MAX_QR_CM, rounded));
}

function cmToPx(cm: number): number {
  return Math.round((cm / 2.54) * 96);
}

export function getHardwareQrUrl(id: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}/hardware/${id}`;
}

export function QrStickerModal({ open, onClose, asset }: QrStickerModalProps) {
  const [sizeCm, setSizeCm] = useState(4.5);
  const [downloading, setDownloading] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  if (!asset) return null;
  const currentAsset = asset;
  const qrUrl = getHardwareQrUrl(currentAsset.id);
  const sizePx = cmToPx(sizeCm);

  async function handleDownloadPng() {
    const svgEl = previewRef.current?.querySelector<SVGSVGElement>(
      '[data-qr-container="true"] svg'
    );
    if (!svgEl) return;
    setDownloading(true);
    try {
      await downloadQrStickerPng(
        svgEl,
        {
          asset_tag: currentAsset.asset_tag,
          name: currentAsset.name,
          serial_number: currentAsset.serial_number || "-",
          headerText:
            currentAsset.category_type === "OFFICE_ASSET"
              ? "BANGKOK MSP · OFFICE ASSET"
              : "BANGKOK MSP · IT ASSET",
        },
        sizePx,
        sizePx
      );
    } finally {
      setDownloading(false);
    }
  }

  const stickerCard = (
    <div
      className="qr-sticker-card mx-auto w-full rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm"
      style={{ maxWidth: `max(calc(${sizeCm}cm + 2.2cm), 260px)` }}
    >
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {currentAsset.category_type === "OFFICE_ASSET"
          ? "BANGKOK MSP · OFFICE ASSET"
          : "BANGKOK MSP · IT ASSET"}
      </div>
      <div data-qr-container="true" className="my-3 flex justify-center">
        <QRCodeSVG
          value={qrUrl}
          size={sizePx}
          level="H"
          includeMargin={true}
          style={{
            width: `${sizeCm}cm`,
            height: `${sizeCm}cm`,
            maxWidth: "100%",
          }}
        />
      </div>
      <div className="text-base font-extrabold font-mono text-slate-900">
        {currentAsset.asset_tag}
      </div>
      <div className="text-xs font-semibold text-slate-700 truncate mt-0.5">
        {currentAsset.name}
      </div>
      <div className="text-[11px] font-mono text-slate-500 mt-1">
        S/N: {currentAsset.serial_number || "-"}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Asset QR Sticker"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="no-print surface-subtle p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">
                QR Size (cm)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {SIZE_PRESETS_CM.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setSizeCm(preset.cm)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                      sizeCm === preset.cm
                        ? "border-blue-300 bg-blue-50 text-blue-700 font-semibold"
                        : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700"
                    }`}
                  >
                    {preset.label} ({preset.cm} cm)
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Square Size ({sizeCm} × {sizeCm} cm)</span>
                <span className="font-mono text-blue-600 font-semibold tabular-nums">
                  {sizeCm} cm
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={MIN_QR_CM}
                  max={MAX_QR_CM}
                  step={0.5}
                  value={sizeCm}
                  onChange={(e) => setSizeCm(clampCm(Number(e.target.value)))}
                  aria-label="QR code size in centimeters"
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min={MIN_QR_CM}
                    max={MAX_QR_CM}
                    step={0.5}
                    value={sizeCm}
                    onChange={(e) => setSizeCm(clampCm(Number(e.target.value)))}
                    aria-label="QR code size cm"
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-mono text-slate-900 text-right tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                  <span className="text-xs text-slate-500">cm</span>
                </div>
              </div>
            </label>
          </div>

          <div ref={previewRef}>{stickerCard}</div>

          <div className="no-print surface-subtle p-2.5 text-[11px] font-mono text-slate-500 break-all">
            {qrUrl}
          </div>

          <div className="no-print flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary">
              Close
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloading}
              className="btn-secondary"
            >
              <Download className="h-4 w-4" />
              {downloading ? "Exporting..." : "Download PNG"}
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
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="qr-print-root">
            <div className="qr-print-page">{stickerCard}</div>
          </div>,
          document.body
        )}
    </>
  );
}
