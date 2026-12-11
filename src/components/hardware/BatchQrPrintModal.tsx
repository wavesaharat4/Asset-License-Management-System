"use client";

import type React from "react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Download, Printer } from "lucide-react";
import type { HardwareAssetRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { getHardwareQrUrl } from "@/components/hardware/QrStickerModal";
import { downloadQrSheetPng, downloadQrStickerPng } from "@/lib/qr-export";

interface BatchQrPrintModalProps {
  open: boolean;
  onClose: () => void;
  assets: HardwareAssetRecord[];
}

const BATCH_SIZE_PRESETS_CM = [
  { label: "S", cm: 2.5 },
  { label: "M", cm: 3.5 },
  { label: "L", cm: 4.5 },
  { label: "XL", cm: 6 },
];

const MIN_BATCH_CM = 2;
const MAX_BATCH_CM = 8;

function clampBatchCm(val: number): number {
  if (Number.isNaN(val)) return MIN_BATCH_CM;
  const rounded = Math.round(val * 10) / 10;
  return Math.max(MIN_BATCH_CM, Math.min(MAX_BATCH_CM, rounded));
}

function cmToPx(cm: number): number {
  return Math.round((cm / 2.54) * 96);
}

export function BatchQrPrintModal({
  open,
  onClose,
  assets,
}: BatchQrPrintModalProps) {
  const [sizeCm, setSizeCm] = useState(3.5);
  const [downloading, setDownloading] = useState(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const sizePx = cmToPx(sizeCm);
  // A4 usable area with 12mm margins on all sides = 18.6cm x 27.3cm
  const cardWidthCm = Math.max(sizeCm + 1.6, 5.4);
  const cardHeightCm = sizeCm + 3.4;
  const gapCm = 0.6;
  const printCols = Math.max(
    1,
    Math.min(3, Math.floor((18.6 + gapCm) / (cardWidthCm + gapCm)))
  );
  const rowsPerPage = Math.max(
    1,
    Math.floor((27.3 + gapCm) / (cardHeightCm + gapCm))
  );
  const itemsPerPage = Math.max(1, printCols * rowsPerPage);

  const printPages: HardwareAssetRecord[][] = [];
  for (let i = 0; i < assets.length; i += itemsPerPage) {
    printPages.push(assets.slice(i, i + itemsPerPage));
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
      sizePx,
      sizePx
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
      await downloadQrSheetPng(items, sizePx, sizePx, printCols);
    } finally {
      setDownloading(false);
    }
  }

  function renderGrid(list: HardwareAssetRecord[], forPrint: boolean) {
    return (
      <div
        className={`qr-batch-grid grid gap-4 ${
          printCols === 1
            ? "grid-cols-1"
            : printCols === 2
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
        }`}
        style={{ "--qr-print-cols": printCols } as React.CSSProperties}
      >
        {list.map((asset) => (
          <div
            key={asset.id}
            ref={
              forPrint
                ? undefined
                : (el) => {
                    cardRefs.current[asset.id] = el;
                  }
            }
            className="qr-sticker-card relative min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 text-center shadow-sm"
          >
            {!forPrint && (
              <button
                type="button"
                onClick={() => handleDownloadSingle(asset)}
                title={`Download PNG for ${asset.asset_tag}`}
                aria-label={`Download PNG for ${asset.asset_tag}`}
                className="no-print absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {asset.category_type === "OFFICE_ASSET"
                ? "BANGKOK MSP · OFFICE ASSET"
                : "BMSP ITAM · BANGKOK MSP"}
            </div>
            <div data-qr-container="true" className="my-2.5 flex justify-center">
              <QRCodeSVG
                value={getHardwareQrUrl(asset.id)}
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
            <div className="text-sm font-extrabold font-mono text-slate-900">
              {asset.asset_tag}
            </div>
            <div className="text-[11px] font-medium text-slate-700 truncate">
              {asset.name}
            </div>
            <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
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
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
            <span>
              Selected <strong className="tabular-nums">{assets.length}</strong>{" "}
              stickers (recommended paper size: A4)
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
              <span className="text-xs font-medium text-slate-700">
                QR Size ({printCols} columns on A4)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {BATCH_SIZE_PRESETS_CM.map((preset) => (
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
                  min={MIN_BATCH_CM}
                  max={MAX_BATCH_CM}
                  step={0.5}
                  value={sizeCm}
                  onChange={(e) => setSizeCm(clampBatchCm(Number(e.target.value)))}
                  aria-label="Batch QR code size in centimeters"
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min={MIN_BATCH_CM}
                    max={MAX_BATCH_CM}
                    step={0.5}
                    value={sizeCm}
                    onChange={(e) => setSizeCm(clampBatchCm(Number(e.target.value)))}
                    aria-label="Batch QR code size cm"
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-mono text-slate-900 text-right tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                  <span className="text-xs text-slate-500">cm</span>
                </div>
              </div>
            </label>
          </div>

          {renderGrid(assets, false)}
        </div>
      </Modal>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="qr-print-root">
            {printPages.map((pageItems, pageIdx) => (
              <div key={pageIdx} className="qr-print-page">
                {renderGrid(pageItems, true)}
              </div>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
