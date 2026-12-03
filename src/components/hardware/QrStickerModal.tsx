"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Download, Lock, Printer, Unlock } from "lucide-react";
import type { HardwareAssetRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { downloadQrStickerPng } from "@/lib/qr-export";

interface QrStickerModalProps {
  open: boolean;
  onClose: () => void;
  asset: HardwareAssetRecord | null;
}

const SIZE_PRESETS = [
  { label: "S", size: 120 },
  { label: "M", size: 180 },
  { label: "L", size: 240 },
  { label: "XL", size: 320 },
];

const MIN_QR_DIM = 80;
const MAX_QR_DIM = 400;

function clampDim(val: number): number {
  if (Number.isNaN(val)) return MIN_QR_DIM;
  return Math.max(MIN_QR_DIM, Math.min(MAX_QR_DIM, val));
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
  const [qrWidth, setQrWidth] = useState(180);
  const [qrHeight, setQrHeight] = useState(180);
  const [lockAspect, setLockAspect] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  if (!asset) return null;
  const currentAsset = asset;
  const qrUrl = getHardwareQrUrl(currentAsset.id);

  function handleWidthChange(next: number) {
    const clamped = clampDim(next);
    setQrWidth(clamped);
    if (lockAspect) setQrHeight(clamped);
  }

  function handleHeightChange(next: number) {
    const clamped = clampDim(next);
    setQrHeight(clamped);
    if (lockAspect) setQrWidth(clamped);
  }

  function handlePreset(size: number) {
    setQrWidth(size);
    setQrHeight(size);
  }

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
        qrWidth,
        qrHeight
      );
    } finally {
      setDownloading(false);
    }
  }

  const stickerCard = (
    <div
      className="qr-sticker-card mx-auto w-full rounded-xl border-2 border-slate-300 bg-white p-4 text-center shadow-sm"
      style={{ maxWidth: Math.max(qrWidth + 64, 280) }}
    >
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {currentAsset.category_type === "OFFICE_ASSET"
          ? "BANGKOK MSP · OFFICE ASSET"
          : "BANGKOK MSP · IT ASSET"}
      </div>
      <div data-qr-container="true" className="my-3 flex justify-center">
        <QRCodeSVG
          value={qrUrl}
          size={Math.max(qrWidth, qrHeight)}
          level="H"
          includeMargin={true}
          preserveAspectRatio="none"
          style={{
            width: `${qrWidth}px`,
            height: `${qrHeight}px`,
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
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-700">
                  QR Size
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !lockAspect;
                    setLockAspect(next);
                    if (next) setQrHeight(qrWidth);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium border backdrop-blur-sm transition-colors ${
                    lockAspect
                      ? "border-sky-300/80 bg-sky-100/80 text-sky-800 shadow-sm"
                      : "border-slate-300/90 bg-white/85 text-slate-700 hover:border-slate-400 hover:bg-white hover:text-slate-900"
                  }`}
                  title={lockAspect ? "1:1 Locked" : "Free Width × Height"}
                >
                  {lockAspect ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Unlock className="h-3 w-3" />
                  )}
                  {lockAspect ? "1:1 Locked" : "Free W×H"}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {SIZE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handlePreset(preset.size)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border backdrop-blur-sm transition-colors ${
                      qrWidth === preset.size && qrHeight === preset.size
                        ? "border-sky-300/90 bg-sky-100/85 text-sky-900 font-semibold shadow-sm"
                        : "border-slate-300/90 bg-white/85 text-slate-700 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800"
                    }`}
                  >
                    {preset.label} ({preset.size})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>กว้าง (Width)</span>
                  <span className="font-mono text-sky-700 font-semibold tabular-nums">{qrWidth}px</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={MIN_QR_DIM}
                    max={MAX_QR_DIM}
                    step={10}
                    value={qrWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    aria-label="QR code width"
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={MIN_QR_DIM}
                    max={MAX_QR_DIM}
                    step={10}
                    value={qrWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    aria-label="QR code width px"
                    className="w-16 rounded-lg border border-slate-200/80 bg-white/80 backdrop-blur-sm px-2 py-1 text-xs font-mono text-slate-900 text-right tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </label>

              <label className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>สูง (Height)</span>
                  <span className="font-mono text-sky-700 font-semibold tabular-nums">{qrHeight}px</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={MIN_QR_DIM}
                    max={MAX_QR_DIM}
                    step={10}
                    value={qrHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    aria-label="QR code height"
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={MIN_QR_DIM}
                    max={MAX_QR_DIM}
                    step={10}
                    value={qrHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    aria-label="QR code height px"
                    className="w-16 rounded-lg border border-slate-200/80 bg-white/80 backdrop-blur-sm px-2 py-1 text-xs font-mono text-slate-900 text-right tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </label>
            </div>
          </div>

          <div ref={previewRef}>{stickerCard}</div>

          <div className="no-print surface-subtle p-2.5 text-[11px] font-mono text-slate-600 break-all">
            {qrUrl}
          </div>

          <div className="no-print flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200/60">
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
          <div className="qr-print-root">{stickerCard}</div>,
          document.body
        )}
    </>
  );
}
