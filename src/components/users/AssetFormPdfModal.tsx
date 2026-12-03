"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, Upload } from "lucide-react";
import type {
  HardwareAssetRecord,
  LicenseAssignmentRecord,
  UserRecord,
} from "@/types/itam";
import { Modal } from "@/components/ui/Modal";

export type PdfFormMode = "BORROW" | "RETURN" | "GENERAL";
type ClassificationLevel = "Confidential" | "Internal" | "Public";

interface AssetFormPdfModalProps {
  open: boolean;
  onClose: () => void;
  user: UserRecord;
  assets: HardwareAssetRecord[];
  mode: PdfFormMode;
  activeLicenses?: LicenseAssignmentRecord[];
  onOpenUpload?: () => void;
}

function formatShortDate(input?: string | Date | null): string {
  if (!input) return "";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mm}-${yy}`;
}

export function AssetFormPdfModal({
  open,
  onClose,
  user,
  assets,
  mode,
  activeLicenses = [],
  onOpenUpload,
}: AssetFormPdfModalProps) {
  const [formMode, setFormMode] = useState<PdfFormMode>(mode);
  const [borrowDate, setBorrowDate] = useState(() => formatShortDate(new Date()));
  const [returnDate, setReturnDate] = useState("");
  const [includeLicenses, setIncludeLicenses] = useState(false);
  const [includeSignature, setIncludeSignature] = useState(true);
  const [classifications, setClassifications] = useState<
    Record<string, ClassificationLevel>
  >({});

  useEffect(() => {
    if (!open) return;
    const today = formatShortDate(new Date());
    setFormMode(mode);
    if (mode === "BORROW") {
      setBorrowDate(today);
      setReturnDate("");
    } else if (mode === "RETURN") {
      setBorrowDate("");
      setReturnDate(today);
    } else {
      setBorrowDate(today);
      setReturnDate("");
    }
    setIncludeLicenses(false);
    setIncludeSignature(true);
    const initialClass: Record<string, ClassificationLevel> = {};
    assets.forEach((a) => {
      initialClass[a.id] = "Internal";
    });
    setClassifications(initialClass);
  }, [open, mode, assets]);

  function toggleClassification(assetId: string, level: ClassificationLevel) {
    setClassifications((prev) => ({
      ...prev,
      [assetId]: level,
    }));
  }

  const totalAssetRows = Math.max(3, assets.length);
  const assetRows = Array.from({ length: totalAssetRows }, (_, idx) => {
    const asset = assets[idx] || null;
    return { idx, asset };
  });

  const licenseRowsSource = includeLicenses ? activeLicenses : [];
  const totalLicenseRows = Math.max(3, licenseRowsSource.length);
  const licenseRows = Array.from({ length: totalLicenseRows }, (_, idx) => {
    return licenseRowsSource[idx] || null;
  });

  const documentSheet = (
    <div className="a4-doc-sheet mx-auto w-full max-w-[794px] bg-white text-slate-900 px-8 py-7 shadow-sm border border-slate-200 font-sans text-[11px] leading-snug">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 pb-3">
        <div className="flex items-baseline select-none">
          <span className="text-[34px] font-black leading-none tracking-tight text-[#b91c1c] font-serif">
            B
          </span>
          <span className="text-[22px] font-extrabold leading-none tracking-tight text-slate-900 ml-0.5">
            MSP
          </span>
        </div>
        <div className="text-right text-[9.5px] leading-tight text-slate-500">
          <div className="font-semibold text-slate-700 text-[10.5px]">
            Bangkok MSP Company Limited
          </div>
          <div>IT Asset &amp; Operations Department</div>
          <div>Internal Asset Management Control</div>
        </div>
      </div>

      {/* Document Title */}
      <h2 className="text-center text-[13px] font-bold text-slate-900 mt-1 mb-4">
        Asset Borrowing &amp; Return Form
      </h2>

      {/* Section 1: Employee Information */}
      <div className="mb-4 space-y-1 text-[11px]">
        <div className="font-bold text-slate-900 mb-1">
          Section 1: Employee Information
        </div>
        <div>
          <span className="font-semibold text-slate-800">Full Name:</span>{" "}
          <span>{user.full_name}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-800">Employee ID:</span>{" "}
          <span>{user.employee_code}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-800">Position:</span>{" "}
          <span>{user.position || "-"}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-800">Department:</span>{" "}
          <span>{user.department}</span>
        </div>
      </div>

      {/* Section 2: Asset Details */}
      <div className="mb-4">
        <div className="font-bold text-slate-900 mb-1.5 text-[11px]">
          Section 2: Asset Details
        </div>
        <table className="w-full border-collapse border border-slate-800 text-[10.5px]">
          <thead>
            <tr className="bg-slate-100/80 text-center font-bold text-slate-900">
              <th className="border border-slate-800 px-2 py-1.5 w-8">No.</th>
              <th className="border border-slate-800 px-2 py-1.5">
                Asset Description
              </th>
              <th className="border border-slate-800 px-2 py-1.5">
                Asset ID / Serial No./Asset Tag
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-14">
                Quantity
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-28">
                Classification
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-20">
                Borrowing Date
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-20">
                Return Date
              </th>
            </tr>
          </thead>
          <tbody>
            {assetRows.map(({ idx, asset }) => {
              const selectedClass = asset
                ? classifications[asset.id] || "Internal"
                : null;
              return (
                <tr key={asset ? asset.id : `empty-asset-${idx}`}>
                  <td className="border border-slate-800 px-2 py-1.5 text-center">
                    {asset ? idx + 1 : ""}
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 font-medium">
                    {asset ? asset.name : ""}
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 font-mono text-[10px]">
                    {asset
                      ? asset.serial_number
                        ? `${asset.serial_number} / ${asset.asset_tag}`
                        : asset.asset_tag
                      : ""}
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 text-center">
                    {asset ? "1" : ""}
                  </td>
                  <td className="border border-slate-800 px-2 py-1 text-[9.5px] leading-relaxed">
                    {(["Confidential", "Internal", "Public"] as ClassificationLevel[]).map(
                      (level) => {
                        const checked = selectedClass === level;
                        return (
                          <div
                            key={level}
                            onClick={
                              asset
                                ? () => toggleClassification(asset.id, level)
                                : undefined
                            }
                            className={`flex items-center gap-1 ${
                              asset ? "cursor-pointer hover:text-sky-700" : ""
                            }`}
                          >
                            <span className="font-mono text-[11px] leading-none">
                              {checked ? "☑" : "☐"}
                            </span>
                            <span>{level}</span>
                          </div>
                        );
                      }
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 text-center font-mono text-[10px]">
                    {asset ? borrowDate : ""}
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 text-center font-mono text-[10px]">
                    {asset ? returnDate : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Section 3: IT Access Provision */}
      <div className="mb-4">
        <div className="font-bold text-slate-900 mb-1.5 text-[11px]">
          Section 3: IT Access Provision (Optional for HR/IT Dept.)
        </div>
        <table className="w-full border-collapse border border-slate-800 text-[10.5px]">
          <thead>
            <tr className="bg-slate-100/80 text-center font-bold text-slate-900">
              <th className="border border-slate-800 px-2 py-1.5">
                System / Account Name
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-28">
                Access Level
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-28">
                Provisioned By
              </th>
              <th className="border border-slate-800 px-2 py-1.5 w-28">
                Date Activated
              </th>
            </tr>
          </thead>
          <tbody>
            {licenseRows.map((lic, idx) => (
              <tr key={lic ? lic.id : `empty-lic-${idx}`}>
                <td className="border border-slate-800 px-2 py-1.5 h-6">
                  {lic ? lic.license_name : ""}
                </td>
                <td className="border border-slate-800 px-2 py-1.5 text-center">
                  {lic ? lic.license_type || "Standard" : ""}
                </td>
                <td className="border border-slate-800 px-2 py-1.5 text-center">
                  {lic ? "IT Admin" : ""}
                </td>
                <td className="border border-slate-800 px-2 py-1.5 text-center font-mono text-[10px]">
                  {lic ? formatShortDate(lic.assigned_at) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Section 4: Usage Conditions & Security Compliance */}
      <div className="mb-5 text-[10.5px] leading-relaxed">
        <div className="font-bold text-slate-900 mb-1 text-[11px]">
          Section 4: Usage Conditions &amp; Security Compliance
        </div>
        <p className="mb-1.5">I acknowledge and agree to the following:</p>
        <ol className="list-decimal pl-5 space-y-1">
          <li>
            All assets listed above remain the property of Bangkok MSP Co., Ltd.
            and are issued solely for business use.
          </li>
          <li>
            I will not use, lend, or transfer the assets for unauthorized or
            personal purposes.
          </li>
          <li>
            I accept full responsibility for the safekeeping and proper use of
            these assets.
          </li>
          <li>
            I will report any loss, damage, or theft immediately to the
            responsible officer.
          </li>
          <li>
            I will comply with the Acceptable Use Policy, the Information
            Security Policy, and any other relevant IT or HR regulations.
          </li>
        </ol>
      </div>

      {/* Signature Block */}
      {includeSignature && (
        <div className="grid grid-cols-2 gap-8 pt-4 pb-4 text-[10.5px]">
          <div className="text-center space-y-1">
            <div className="h-9 border-b border-dotted border-slate-700 mx-6" />
            <div className="font-semibold text-slate-800">
              Borrower Signature ({user.full_name})
            </div>
            <div className="text-slate-600">
              Date: ____ / ____ / ________
            </div>
          </div>
          <div className="text-center space-y-1">
            <div className="h-9 border-b border-dotted border-slate-700 mx-6" />
            <div className="font-semibold text-slate-800">
              IT Officer Signature (Issued / Received By)
            </div>
            <div className="text-slate-600">
              Date: ____ / ____ / ________
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-300 text-[10px] font-medium text-slate-700">
        <span>BMSP_FM_016_HRL_010_Rev1.0</span>
        <span>INTERNAL USE</span>
        <span>CREATED 19 Feb 2026</span>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Asset Borrowing & Return Form (PDF)"
        subtitle={`${user.employee_code} · ${user.full_name} (${assets.length} item${assets.length === 1 ? "" : "s"})`}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="no-print surface-subtle p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-700 mr-1">
                  Form Mode:
                </span>
                {(
                  [
                    { value: "BORROW", label: "ยืม (Borrow)" },
                    { value: "RETURN", label: "คืน (Return)" },
                    { value: "GENERAL", label: "ทั่วไป (Both)" },
                  ] as Array<{ value: PdfFormMode; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setFormMode(item.value);
                      const today = formatShortDate(new Date());
                      if (item.value === "BORROW") {
                        setBorrowDate(today);
                        setReturnDate("");
                      } else if (item.value === "RETURN") {
                        setReturnDate(today);
                      }
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors backdrop-blur-sm ${
                      formMode === item.value
                        ? "bg-slate-900/90 border-slate-900 text-white shadow-sm"
                        : "bg-white/85 border-slate-300/90 text-slate-700 hover:border-slate-400 hover:bg-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenUpload && (
                  <button
                    type="button"
                    onClick={onOpenUpload}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Signed Copy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary px-3.5 py-1.5 text-xs"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save as PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/75">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Borrowing Date
                </label>
                <input
                  type="text"
                  value={borrowDate}
                  onChange={(e) => setBorrowDate(e.target.value)}
                  placeholder="DD-MM-YY"
                  className="input-dark py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Return Date
                </label>
                <input
                  type="text"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  placeholder="DD-MM-YY (optional)"
                  className="input-dark py-1.5 text-xs font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLicenses}
                  onChange={(e) => setIncludeLicenses(e.target.checked)}
                />
                Include Licenses (Sec 3)
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSignature}
                  onChange={(e) => setIncludeSignature(e.target.checked)}
                />
                Include Signature Block
              </label>
            </div>
            <p className="text-[11px] text-slate-600">
              หมายเหตุ: สามารถคลิกเปลี่ยนช่อง Classification (Confidential / Internal / Public) ในตารางตัวอย่างก่อนกด Print / Save as PDF ได้ทันที
            </p>
          </div>

          {/* Live A4 Preview */}
          <div className="overflow-x-auto rounded-2xl border border-white/80 bg-white/45 backdrop-blur-md p-4">
            {documentSheet}
          </div>
        </div>
      </Modal>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="a4-doc-print-root">{documentSheet}</div>,
          document.body
        )}
    </>
  );
}
