"use client";

import type React from "react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Download, Lock, Printer, Unlock } from "lucide-react";
import type { HardwareAssetRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { getHardwareQrUrl } from "@/components/hardware/QrStickerModal";
import { downloadQrSheetPng, downloadQrStickerPng } from "@/lib/qr-export";

interface BatchQrPrintModalProps {
  open: boolean;
  onClose: () => void;
  assets: HardwareAssetRecord[];
}

const BATCH_SIZE_PRESETS = [
  { label: "S", size: 110 },
  { label: "M", size: 150 },
  { label: "L", size: 190 },
  { label: "XL", size: 230 },
];

const MIN_BATCH_DIM = 80;
const MAX_BATCH_DIM = 320;

function clampBatchDim(val: number): number {
  if (Number.isNaN(val)) return MIN_BATCH_DIM;
  return Math.max(MIN_BATCH_DIM, Math.min(MAX_BATCH_DIM, val));
}

export function BatchQrPrintModal({
  open,
  onClose,
  assets,
}: BatchQrPrintModalProps) {
  const [qrWidth, setQrWidth] = useState(150);
  const [qrHeight, setQrHeight] = useState(150);
  const [lockAspect, setLockAspect] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const printCols = qrWidth > 200 ? 2 : 3;

  function handleWidthChange(next: number) {
    const clamped = clampBatchDim(next);
    setQrWidth(clamped);
    if (lockAspect) setQrHeight(clamped);
  }

  function handleHeightChange(next: number) {
    const clamped = clampBatchDim(next);
    setQrHeight(clamped);
    if (lockAspect) setQrWidth(clamped);
  }

  function handlePreset(size: number) {
    setQrWidth(size);
    setQrHeight(size);
  }

  function getQrSvg(assetId: string): SVGSVGElement | null {
    return (
      cardRefs.current[assetId]?.querySelector<SVGSVGElement>(
        '[data-qr-container="true"] svg'
      ) ?? null
    );
  }

  async function handleDownloadSingle(asset: HardwareAssetRecord) {
    const svgEl = getQrSvg(asset.id);
    if (!svgEl) return;
    await downloadQrStickerPng(
      svgEl,
      {
        asset_tag: asset.asset_tag,
        name: asset.name,
        serial_number: asset.serial_number || "-",
        headerText:
          asset.category_type === "OFFICE_ASSET"
            ? "BANGKOK MSP · OFFICE ASSET"
            : "BMSP ITAM · BANGKOK MSP",
      },
      qrWidth,
      qrHeight
    );
  }

  async function handleDownloadSheet() {
    const items = assets
      .map((asset) => {
        const svgEl = getQrSvg(asset.id);
        if (!svgEl) return null;
        return {
          svgEl,
          meta: {
            asset_tag: asset.asset_tag,
            name: asset.name,
            serial_number: asset.serial_number || "-",
            headerText:
              asset.category_type === "OFFICE_ASSET"
                ? "BANGKOK MSP · OFFICE ASSET"
                : "BMSP ITAM · BANGKOK MSP",
          },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (items.length === 0) return;

    setDownloading(true);
    try {
      await downloadQrSheetPng(items, qrWidth, qrHeight, printCols);
    } finally {
      setDownloading(false);
    }
  }

  function renderGrid(forPrint: boolean) {
    return (
      <div
        className={`qr-batch-grid grid gap-4 ${
          qrWidth > 200
            ? "grid-cols-1 sm:grid-cols-2"
            : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
        }`}
        style={{ "--qr-print-cols": printCols } as React.CSSProperties}
      >
        {assets.map((asset) => (
          <div
            key={asset.id}
            ref={
              forPrint
                ? undefined
                : (el) => {
                    cardRefs.current[asset.id] = el;
                  }
            }
            className="qr-sticker-card relative rounded-xl border border-slate-300 bg-white p-3 text-center flex flex-col items-center"
          >
            {!forPrint && (
              <button
                type="button"
                onClick={() => handleDownloadSingle(asset)}
                title={`Download ${asset.asset_tag} PNG`}
                aria-label={`Download ${asset.asset_tag} PNG`}
                className="no-print absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white/90 text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {asset.category_type === "OFFICE_ASSET"
                ? "BANGKOK MSP · OFFICE ASSET"
                : "BMSP ITAM · BANGKOK MSP"}
            </div>
            <div data-qr-container="true" className="my-2 flex justify-center">
              <QRCodeSVG
                value={getHardwareQrUrl(asset.id)}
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
            <div className="text-sm font-extrabold font-mono text-slate-900">
              {asset.asset_tag}
            </div>
            <div className="text-[11px] font-medium text-slate-700 line-clamp-1">
              {asset.name}
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              S/N: {asset.serial_number || "-"}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={`A4 QR Sticker Sheet (${assets.length} items)`}
        maxWidthClass="max-w-5xl"
      >
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50/80 backdrop-blur-md px-4 py-2.5 text-xs text-sky-900">
            <span>
              Selected <strong className="tabular-nums">{assets.length}</strong> stickers (แนะนำตั้งค่ากระดาษ A4 ก่อนพิมพ์)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSheet}
                disabled={downloading || assets.length === 0}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading ? "Exporting..." : "Download PNG"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary px-3.5 py-1.5 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print A4
              </button>
            </div>
          </div>

          <div className="no-print surface-subtle p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-700">
                  QR Size ({printCols} columns on A4)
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
                {BATCH_SIZE_PRESETS.map((preset) => (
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
                    min={MIN_BATCH_DIM}
                    max={MAX_BATCH_DIM}
                    step={10}
                    value={qrWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    aria-label="Batch QR code width"
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={MIN_BATCH_DIM}
                    max={MAX_BATCH_DIM}
                    step={10}
                    value={qrWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    aria-label="Batch QR code width px"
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
                    min={MIN_BATCH_DIM}
                    max={MAX_BATCH_DIM}
                    step={10}
                    value={qrHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    aria-label="Batch QR code height"
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={MIN_BATCH_DIM}
                    max={MAX_BATCH_DIM}
                    step={10}
                    value={qrHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    aria-label="Batch QR code height px"
                    className="w-16 rounded-lg border border-slate-200/80 bg-white/80 backdrop-blur-sm px-2 py-1 text-xs font-mono text-slate-900 text-right tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </label>
            </div>
          </div>

          {renderGrid(false)}
        </div>
      </Modal>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="qr-print-root">{renderGrid(true)}</div>,
          document.body
        )}
    </>
  );
}
