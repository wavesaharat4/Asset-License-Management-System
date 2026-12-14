"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, Printer, RotateCcw, Trash2, Upload } from "lucide-react";
import type {
  HardwareAssetRecord,
  LicenseAssignmentRecord,
  SessionUser,
  UserRecord,
} from "@/types/itam";
import { getCached, setCached } from "@/lib/client-cache";
import { calculateDepreciation } from "@/lib/depreciation";
import { formatTHB } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";

export type PdfFormMode = "BORROW" | "RETURN";
type ClassificationLevel = "Confidential" | "Internal" | "Public";
type ReturnCondition = "Good" | "Damaged" | "Missing Item";

interface EditableAssetRow {
  key: string;
  assetId?: string;
  description: string;
  assetCode: string;
  quantity: string;
  classification: ClassificationLevel | null;
  condition: ReturnCondition | null;
  date: string;
  purchaseCostText: string;
  depreciationText: string;
  netBookValueText: string;
}

interface EditableLicenseRow {
  key: string;
  systemName: string;
  accessLevel: string;
  officerName: string;
  date: string;
}

interface AssetFormPdfModalProps {
  open: boolean;
  onClose: () => void;
  user: UserRecord;
  assets: HardwareAssetRecord[];
  mode: PdfFormMode;
  activeLicenses?: LicenseAssignmentRecord[];
  onOpenUpload?: (activeMode: PdfFormMode) => void;
}

const DEFAULT_BORROW_TERMS = [
  "All assets listed above remain the property of Bangkok MSP Co., Ltd. and are issued solely for business use.",
  "I will not use, lend, or transfer the assets for unauthorized or personal purposes.",
  "I accept full responsibility for the safekeeping and proper use of these assets.",
  "I will report any loss, damage, or theft immediately to the responsible officer.",
  "I will comply with the Acceptable Use Policy, the Information Security Policy, and any other relevant IT or HR regulations.",
];

const DEFAULT_RETURN_TERMS = [
  "All assets and accompanying accessories listed above have been returned to Bangkok MSP Co., Ltd.",
  "Any physical damage, missing components, or functional issues have been inspected and recorded in the Condition column above.",
  "All company data remaining on the returned devices may be backed up, transferred, or securely wiped in accordance with IT Security Policy.",
  "Associated IT accounts and software licenses listed above will be revoked or reassigned as appropriate.",
];

function formatIsoDate(input: Date): string {
  const yyyy = input.getFullYear();
  const mm = String(input.getMonth() + 1).padStart(2, "0");
  const dd = String(input.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatShortDate(input?: string | Date | null): string {
  if (!input) return "";
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [yyyy, mm, dd] = input.split("-");
    return `${dd}-${mm}-${yyyy.slice(-2)}`;
  }
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mm}-${yy}`;
}

function parseCurrencyNumber(text: string): number {
  const cleaned = text.replace(/[^0-9.-]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function computeAssetDepreciationTexts(
  asset: HardwareAssetRecord,
  asOfIso?: string
) {
  const asOfDate =
    asOfIso && /^\d{4}-\d{2}-\d{2}$/.test(asOfIso)
      ? new Date(`${asOfIso}T00:00:00+07:00`)
      : new Date();
  const dep = calculateDepreciation({
    purchaseCost: asset.purchase_cost,
    purchaseDate: asset.purchase_date,
    usefulLifeYears:
      asset.useful_life_years ?? (asset.category_type === "OFFICE_ASSET" ? 5 : 3),
    salvageValue: asset.salvage_value ?? 1,
    asOfDate,
  });
  return {
    purchaseCostText: formatTHB(dep.purchaseCost),
    depreciationText: formatTHB(dep.accumulatedDepreciation),
    netBookValueText: formatTHB(dep.netBookValue),
  };
}

function buildAssetRows(
  assets: HardwareAssetRecord[],
  dateStr: string,
  asOfIso?: string
): EditableAssetRow[] {
  const total = Math.max(3, assets.length);
  return Array.from({ length: total }, (_, idx) => {
    const asset = assets[idx] || null;
    if (!asset) {
      return {
        key: `empty-asset-${idx}`,
        description: "",
        assetCode: "",
        quantity: "",
        classification: null,
        condition: null,
        date: "",
        purchaseCostText: "",
        depreciationText: "",
        netBookValueText: "",
      };
    }
    const depTexts = computeAssetDepreciationTexts(asset, asOfIso);
    return {
      key: asset.id,
      assetId: asset.id,
      description: asset.name,
      assetCode: asset.serial_number
        ? `${asset.serial_number} / ${asset.asset_tag}`
        : asset.asset_tag,
      quantity: "1",
      classification: "Internal",
      condition: "Good",
      date: dateStr,
      ...depTexts,
    };
  });
}

function buildLicenseRows(
  activeLicenses: LicenseAssignmentRecord[],
  includeLicenses: boolean,
  isBorrow: boolean,
  officer: string,
  dateStr: string
): EditableLicenseRow[] {
  const source = includeLicenses ? activeLicenses : [];
  const total = Math.max(3, source.length);
  return Array.from({ length: total }, (_, idx) => {
    const lic = source[idx] || null;
    if (!lic) {
      return {
        key: `empty-lic-${idx}`,
        systemName: "",
        accessLevel: "",
        officerName: "",
        date: "",
      };
    }
    return {
      key: lic.id,
      systemName: lic.license_name || "",
      accessLevel: lic.license_type || "Standard",
      officerName: officer || "IT Officer",
      date: isBorrow ? formatShortDate(lic.assigned_at) : dateStr,
    };
  });
}

const inlineInputCls =
  "w-full bg-transparent border border-transparent hover:border-sky-300 focus:border-sky-500 focus:bg-sky-50/40 rounded px-1 py-0.5 focus:outline-none transition-colors";

function AutoGrowTextarea({
  value,
  onChange,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const syncHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  useEffect(() => {
    syncHeight();
    const raf = requestAnimationFrame(syncHeight);
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [value, syncHeight]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${inlineInputCls} block overflow-hidden resize-none whitespace-pre-wrap break-words leading-snug ${className}`}
    />
  );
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
  const [formDateIso, setFormDateIso] = useState(() =>
    formatIsoDate(new Date())
  );
  const formDate = formatShortDate(formDateIso);
  const [includeLicenses, setIncludeLicenses] = useState(false);
  const [includeDepreciation, setIncludeDepreciation] = useState(true);
  const [includeSignature, setIncludeSignature] = useState(true);
  const [issuerName, setIssuerName] = useState<string>(
    () => getCached<SessionUser>("/api/auth/me")?.full_name ?? ""
  );

  // Editable document fields
  const [companyName, setCompanyName] = useState("Bangkok MSP Company Limited");
  const [deptHeader, setDeptHeader] = useState(
    "555/2, Floor B, SSP Tower, Soi Sukhumvit 63 (Ekkamai),"
  );
  const [subHeader, setSubHeader] = useState(
    "Khlong Tan Nuea, Watthana, Bangkok 10110"
  );
  const [phoneHeader, setPhoneHeader] = useState("Tel. 02-055-6464");
  const [docTitle, setDocTitle] = useState("Asset Borrowing Form");

  const [empName, setEmpName] = useState(user.full_name);
  const [empCode, setEmpCode] = useState(user.employee_code);
  const [empPosition, setEmpPosition] = useState(user.position || "-");
  const [empDepartment, setEmpDepartment] = useState(user.department);

  const [assetRows, setAssetRows] = useState<EditableAssetRow[]>([]);
  const [licenseRows, setLicenseRows] = useState<EditableLicenseRow[]>([]);

  const [termsTitle, setTermsTitle] = useState(
    "Section 4: Usage Conditions & Security Compliance"
  );
  const [termsIntro, setTermsIntro] = useState(
    "I acknowledge and agree to the following:"
  );
  const [termsItems, setTermsItems] = useState<string[]>(DEFAULT_BORROW_TERMS);

  const [leftSignerLabel, setLeftSignerLabel] = useState("");
  const [rightSignerLabel, setRightSignerLabel] = useState("");
  const [leftDateLine, setLeftDateLine] = useState("Date: ____ / ____ / ________");
  const [rightDateLine, setRightDateLine] = useState("Date: ____ / ____ / ________");

  const initForMode = useCallback(
    (targetMode: PdfFormMode, targetIncludeLicenses: boolean, officer: string) => {
      const now = new Date();
      const todayIso = formatIsoDate(now);
      const today = formatShortDate(todayIso);
      const isB = targetMode === "BORROW";
      setFormMode(targetMode);
      setFormDateIso(todayIso);
      setCompanyName("Bangkok MSP Company Limited");
      setDeptHeader("555/2, Floor B, SSP Tower, Soi Sukhumvit 63 (Ekkamai),");
      setSubHeader("Khlong Tan Nuea, Watthana, Bangkok 10110");
      setPhoneHeader("Tel. 02-055-6464");
      setDocTitle(isB ? "Asset Borrowing Form" : "Asset Return Form");
      setEmpName(user.full_name);
      setEmpCode(user.employee_code);
      setEmpPosition(user.position || "-");
      setEmpDepartment(user.department);
      setAssetRows(buildAssetRows(assets, today, todayIso));
      setLicenseRows(
        buildLicenseRows(
          activeLicenses,
          targetIncludeLicenses,
          isB,
          officer,
          today
        )
      );
      setTermsTitle(
        isB
          ? "Section 4: Usage Conditions & Security Compliance"
          : "Section 4: Return Confirmation & Data Handling"
      );
      setTermsIntro(
        isB
          ? "I acknowledge and agree to the following:"
          : "I confirm and acknowledge the following:"
      );
      setTermsItems(isB ? [...DEFAULT_BORROW_TERMS] : [...DEFAULT_RETURN_TERMS]);
      setLeftSignerLabel(
        isB
          ? `Borrower Signature (${user.full_name})`
          : `Returned By (${user.full_name})`
      );
      setRightSignerLabel(
        isB
          ? `Issued By (${officer || "IT Officer"})`
          : `Received & Inspected By (${officer || "IT Officer"})`
      );
      setLeftDateLine("Date: ____ / ____ / ________");
      setRightDateLine("Date: ____ / ____ / ________");
    },
    [user, assets, activeLicenses]
  );

  // Fetch logged-in admin name when modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.user) {
          const fullName = data.user.full_name || "";
          setCached("/api/auth/me", data.user);
          setIssuerName(fullName);
          if (fullName) {
            setRightSignerLabel((prev) =>
              prev.includes("IT Officer")
                ? prev.replace("IT Officer", fullName)
                : prev
            );
          }
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Reset form state whenever modal opens
  useEffect(() => {
    if (!open) return;
    setIncludeLicenses(false);
    setIncludeSignature(true);
    initForMode(mode, false, issuerName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, assets, user.id]);

  function handleModeSwitch(nextMode: PdfFormMode) {
    initForMode(nextMode, includeLicenses, issuerName);
  }

  function handleDateChange(nextIso: string) {
    setFormDateIso(nextIso);
    const formatted = formatShortDate(nextIso);
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    setAssetRows((prev) =>
      prev.map((row) => {
        if (!row.description && !row.assetCode) return row;
        const matched = row.assetId ? assetMap.get(row.assetId) : undefined;
        const depPatch = matched
          ? computeAssetDepreciationTexts(matched, nextIso)
          : {};
        return { ...row, date: formatted, ...depPatch };
      })
    );
    if (formMode === "RETURN") {
      setLicenseRows((prev) =>
        prev.map((row) =>
          row.systemName ? { ...row, date: formatted } : row
        )
      );
    }
  }

  function handleToggleIncludeLicenses(checked: boolean) {
    setIncludeLicenses(checked);
    setLicenseRows(
      buildLicenseRows(
        activeLicenses,
        checked,
        formMode === "BORROW",
        issuerName,
        formDate
      )
    );
  }

  function updateAssetRow(
    key: string,
    patch: Partial<EditableAssetRow>
  ) {
    setAssetRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  }

  function addAssetRow() {
    setAssetRows((prev) => [
      ...prev,
      {
        key: `custom-asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: "",
        assetCode: "",
        quantity: "1",
        classification: "Internal",
        condition: "Good",
        date: formDate,
        purchaseCostText: "",
        depreciationText: "",
        netBookValueText: "",
      },
    ]);
  }

  function removeAssetRow(key: string) {
    setAssetRows((prev) =>
      prev.length > 1 ? prev.filter((r) => r.key !== key) : prev
    );
  }

  function updateLicenseRow(
    key: string,
    patch: Partial<EditableLicenseRow>
  ) {
    setLicenseRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  }

  function addLicenseRow() {
    setLicenseRows((prev) => [
      ...prev,
      {
        key: `custom-lic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        systemName: "",
        accessLevel: "Standard",
        officerName: issuerName || "IT Officer",
        date: formDate,
      },
    ]);
  }

  function removeLicenseRow(key: string) {
    setLicenseRows((prev) =>
      prev.length > 1 ? prev.filter((r) => r.key !== key) : prev
    );
  }

  const isBorrow = formMode === "BORROW";

  const totalPurchaseCost = assetRows.reduce(
    (sum, r) => sum + parseCurrencyNumber(r.purchaseCostText),
    0
  );
  const totalNetBookValue = assetRows.reduce(
    (sum, r) => sum + parseCurrencyNumber(r.netBookValueText),
    0
  );

  function renderDocumentSheet(editable: boolean) {
    let numberedRow = 0;

    return (
      <div className="a4-doc-sheet mx-auto w-full max-w-[794px] bg-white text-slate-900 px-8 py-7 shadow-sm border border-slate-200 font-sans text-[11px] leading-snug">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/bmsp-logo.png"
            alt="BMSP"
            className="h-9 w-auto object-contain select-none shrink-0"
          />
          <div className="ml-auto w-[255px] text-left text-[9.5px] leading-tight text-slate-500">
            {editable ? (
              <div className="space-y-0.5">
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className={`${inlineInputCls} px-0 text-left font-semibold text-slate-700 text-[10.5px]`}
                />
                <input
                  type="text"
                  value={deptHeader}
                  onChange={(e) => setDeptHeader(e.target.value)}
                  className={`${inlineInputCls} px-0 text-left text-[9.5px] text-slate-500`}
                />
                <input
                  type="text"
                  value={subHeader}
                  onChange={(e) => setSubHeader(e.target.value)}
                  className={`${inlineInputCls} px-0 text-left text-[9.5px] text-slate-500`}
                />
                <input
                  type="text"
                  value={phoneHeader}
                  onChange={(e) => setPhoneHeader(e.target.value)}
                  className={`${inlineInputCls} px-0 text-left text-[9.5px] text-slate-500`}
                />
              </div>
            ) : (
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-700 text-[10.5px]">
                  {companyName}
                </div>
                <div>{deptHeader}</div>
                <div>{subHeader}</div>
                <div>{phoneHeader}</div>
              </div>
            )}
          </div>
        </div>

        {/* Document Title */}
        <div className="mt-1 mb-4 text-center">
          {editable ? (
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className={`${inlineInputCls} text-center text-[13px] font-bold text-slate-900`}
            />
          ) : (
            <h2 className="text-center text-[13px] font-bold text-slate-900">
              {docTitle}
            </h2>
          )}
        </div>

        {/* Section 1: Employee Information */}
        <div className="mb-4 space-y-1 text-[11px]">
          <div className="font-bold text-slate-900 mb-1">
            Section 1: Employee Information
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 shrink-0">
              Full Name:
            </span>
            {editable ? (
              <input
                type="text"
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                className={inlineInputCls}
              />
            ) : (
              <span>{empName}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 shrink-0">
              Employee ID:
            </span>
            {editable ? (
              <input
                type="text"
                value={empCode}
                onChange={(e) => setEmpCode(e.target.value)}
                className={inlineInputCls}
              />
            ) : (
              <span>{empCode}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 shrink-0">
              Position:
            </span>
            {editable ? (
              <input
                type="text"
                value={empPosition}
                onChange={(e) => setEmpPosition(e.target.value)}
                className={inlineInputCls}
              />
            ) : (
              <span>{empPosition}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 shrink-0">
              Department:
            </span>
            {editable ? (
              <input
                type="text"
                value={empDepartment}
                onChange={(e) => setEmpDepartment(e.target.value)}
                className={inlineInputCls}
              />
            ) : (
              <span>{empDepartment}</span>
            )}
          </div>
        </div>

        {/* Section 2: Asset Details */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <div className="font-bold text-slate-900 text-[11px]">
              {isBorrow
                ? "Section 2: Borrowed Asset Details"
                : "Section 2: Returned Asset Details & Inspection"}
            </div>
            {editable && (
              <button
                type="button"
                onClick={addAssetRow}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Plus className="h-3 w-3" />
                Add Row
              </button>
            )}
          </div>
          <table className="w-full border-collapse border border-slate-800 text-[10.5px]">
            <thead>
              <tr className="bg-slate-100/80 text-center font-bold text-slate-900">
                <th className="border border-slate-800 px-1.5 py-1.5 w-7">No.</th>
                <th className="border border-slate-800 px-2 py-1.5 min-w-[140px]">
                  Asset Description
                </th>
                <th className="border border-slate-800 px-2 py-1.5 min-w-[130px]">
                  Asset ID / Serial No. / Asset Tag
                </th>
                <th className="border border-slate-800 px-1.5 py-1.5 w-10">
                  Qty
                </th>
                <th className="border border-slate-800 px-1.5 py-1.5 w-24">
                  {isBorrow ? "Classification" : "Condition"}
                </th>
                <th className="border border-slate-800 px-1.5 py-1.5 w-[72px]">
                  {isBorrow ? "Borrow Date" : "Return Date"}
                </th>
                {includeDepreciation && (
                  <>
                    <th className="border border-slate-800 px-1.5 py-1.5 w-[76px]">
                      Purchase Cost
                    </th>
                    <th className="border border-slate-800 px-1.5 py-1.5 w-[82px]">
                      Net Book Value
                    </th>
                  </>
                )}
                {editable && (
                  <th className="no-print border border-slate-800 px-1 py-1.5 w-7" />
                )}
              </tr>
            </thead>
            <tbody>
              {assetRows.map((row) => {
                const hasContent = Boolean(
                  row.description.trim() || row.assetCode.trim()
                );
                if (hasContent) numberedRow += 1;
                const rowNumber = hasContent ? numberedRow : "";

                return (
                  <tr key={row.key}>
                    <td className="border border-slate-800 px-2 py-1.5 text-center">
                      {rowNumber}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1 font-medium align-middle">
                      {editable ? (
                        <AutoGrowTextarea
                          value={row.description}
                          onChange={(val) =>
                            updateAssetRow(row.key, { description: val })
                          }
                          placeholder="Item name..."
                          className="font-medium"
                        />
                      ) : (
                        <div className="px-0.5 whitespace-pre-wrap break-words leading-snug">
                          {row.description}
                        </div>
                      )}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1 font-mono text-[10px] align-middle">
                      {editable ? (
                        <AutoGrowTextarea
                          value={row.assetCode}
                          onChange={(val) =>
                            updateAssetRow(row.key, { assetCode: val })
                          }
                          placeholder="S/N or Asset Tag"
                          className="font-mono text-[10px] break-words"
                        />
                      ) : (
                        <div className="px-0.5 whitespace-pre-wrap break-words leading-snug">
                          {row.assetCode}
                        </div>
                      )}
                    </td>
                    <td className="border border-slate-800 px-1 py-1 text-center">
                      {editable ? (
                        <input
                          type="text"
                          value={row.quantity}
                          onChange={(e) =>
                            updateAssetRow(row.key, {
                              quantity: e.target.value,
                            })
                          }
                          className={`${inlineInputCls} text-center`}
                        />
                      ) : (
                        row.quantity
                      )}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-[9.5px] leading-relaxed">
                      {isBorrow
                        ? (
                          [
                            "Confidential",
                            "Internal",
                            "Public",
                          ] as ClassificationLevel[]
                        ).map((level) => {
                          const checked = row.classification === level;
                          return (
                            <div
                              key={level}
                              onClick={
                                editable
                                  ? () =>
                                    updateAssetRow(row.key, {
                                      classification:
                                        checked ? null : level,
                                    })
                                  : undefined
                              }
                              className={`flex items-center gap-1 ${editable
                                ? "cursor-pointer hover:text-sky-700"
                                : ""
                                }`}
                            >
                              <span className="font-mono text-[11px] leading-none">
                                {checked ? "☑" : "☐"}
                              </span>
                              <span>{level}</span>
                            </div>
                          );
                        })
                        : (
                          [
                            "Good",
                            "Damaged",
                            "Missing Item",
                          ] as ReturnCondition[]
                        ).map((cond) => {
                          const checked = row.condition === cond;
                          return (
                            <div
                              key={cond}
                              onClick={
                                editable
                                  ? () =>
                                    updateAssetRow(row.key, {
                                      condition: checked ? null : cond,
                                    })
                                  : undefined
                              }
                              className={`flex items-center gap-1 ${editable
                                ? "cursor-pointer hover:text-sky-700"
                                : ""
                                }`}
                            >
                              <span className="font-mono text-[11px] leading-none">
                                {checked ? "☑" : "☐"}
                              </span>
                              <span>{cond}</span>
                            </div>
                          );
                        })}
                    </td>
                    <td className="border border-slate-800 px-1 py-1 text-center font-mono text-[10px]">
                      {editable ? (
                        <input
                          type="text"
                          value={row.date}
                          onChange={(e) =>
                            updateAssetRow(row.key, { date: e.target.value })
                          }
                          placeholder="DD-MM-YY"
                          className={`${inlineInputCls} text-center font-mono text-[10px]`}
                        />
                      ) : (
                        row.date
                      )}
                    </td>
                    {includeDepreciation && (
                      <>
                        <td className="border border-slate-800 px-1.5 py-1 text-right font-mono text-[10px]">
                          {editable ? (
                            <input
                              type="text"
                              value={row.purchaseCostText}
                              onChange={(e) =>
                                updateAssetRow(row.key, {
                                  purchaseCostText: e.target.value,
                                })
                              }
                              placeholder="฿0"
                              className={`${inlineInputCls} text-right text-slate-700 font-mono text-[10px]`}
                            />
                          ) : (
                            row.purchaseCostText
                          )}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-right font-mono text-[10px] font-semibold text-slate-900">
                          {editable ? (
                            <input
                              type="text"
                              value={row.netBookValueText}
                              onChange={(e) =>
                                updateAssetRow(row.key, {
                                  netBookValueText: e.target.value,
                                })
                              }
                              placeholder="฿0"
                              className={`${inlineInputCls} text-right font-semibold text-slate-900 font-mono text-[10px]`}
                            />
                          ) : (
                            row.netBookValueText
                          )}
                        </td>
                      </>
                    )}
                    {editable && (
                      <td className="no-print border border-slate-800 px-1 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeAssetRow(row.key)}
                          disabled={assetRows.length <= 1}
                          title="Remove row"
                          className="p-0.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            {includeDepreciation && (
              <tfoot>
                <tr className="bg-slate-50 font-semibold text-slate-900">
                  <td
                    colSpan={6}
                    className="border border-slate-800 px-2 py-1.5 text-right text-[10px]"
                  >
                    Total{formDate ? ` (as of ${formDate})` : ""}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-1.5 text-right font-mono text-[10px]">
                    {formatTHB(totalPurchaseCost)}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-1.5 text-right font-mono text-[10px]">
                    {formatTHB(totalNetBookValue)}
                  </td>
                  {editable && (
                    <td className="no-print border border-slate-800 px-1 py-1.5" />
                  )}
                </tr>
              </tfoot>
            )}
          </table>
          {includeDepreciation && (
            <div className="mt-1 text-right text-[9.5px] text-slate-500">
              * Net Book Value calculated using straight-line depreciation
              {formDate ? ` as of ${formDate}` : ""}.
            </div>
          )}
        </div>

        {/* Section 3: IT Access Provision / Revocation */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <div className="font-bold text-slate-900 text-[11px]">
              {isBorrow
                ? "Section 3: IT Access Provision (Optional for HR/IT Dept.)"
                : "Section 3: IT Access & License Revocation (Optional for HR/IT Dept.)"}
            </div>
            {editable && (
              <button
                type="button"
                onClick={addLicenseRow}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Plus className="h-3 w-3" />
                Add Row
              </button>
            )}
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
                <th className="border border-slate-800 px-2 py-1.5 w-32">
                  {isBorrow ? "Provisioned By" : "Revoked By"}
                </th>
                <th className="border border-slate-800 px-2 py-1.5 w-28">
                  {isBorrow ? "Date Activated" : "Date Revoked"}
                </th>
                {editable && (
                  <th className="no-print border border-slate-800 px-1 py-1.5 w-7" />
                )}
              </tr>
            </thead>
            <tbody>
              {licenseRows.map((lic) => (
                <tr key={lic.key}>
                  <td className="border border-slate-800 px-1.5 py-1 h-6">
                    {editable ? (
                      <input
                        type="text"
                        value={lic.systemName}
                        onChange={(e) =>
                          updateLicenseRow(lic.key, {
                            systemName: e.target.value,
                          })
                        }
                        className={inlineInputCls}
                      />
                    ) : (
                      <span className="px-0.5">{lic.systemName}</span>
                    )}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-1 text-center">
                    {editable ? (
                      <input
                        type="text"
                        value={lic.accessLevel}
                        onChange={(e) =>
                          updateLicenseRow(lic.key, {
                            accessLevel: e.target.value,
                          })
                        }
                        className={`${inlineInputCls} text-center`}
                      />
                    ) : (
                      lic.accessLevel
                    )}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-1 text-center">
                    {editable ? (
                      <input
                        type="text"
                        value={lic.officerName}
                        onChange={(e) =>
                          updateLicenseRow(lic.key, {
                            officerName: e.target.value,
                          })
                        }
                        className={`${inlineInputCls} text-center`}
                      />
                    ) : (
                      lic.officerName
                    )}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-1 text-center font-mono text-[10px]">
                    {editable ? (
                      <input
                        type="text"
                        value={lic.date}
                        onChange={(e) =>
                          updateLicenseRow(lic.key, { date: e.target.value })
                        }
                        className={`${inlineInputCls} text-center font-mono text-[10px]`}
                      />
                    ) : (
                      lic.date
                    )}
                  </td>
                  {editable && (
                    <td className="no-print border border-slate-800 px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeLicenseRow(lic.key)}
                        disabled={licenseRows.length <= 1}
                        title="Remove row"
                        className="p-0.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 4: Terms / Return Confirmation */}
        <div className="mb-5 text-[10.5px] leading-relaxed">
          <div className="flex items-center justify-between gap-2 mb-1">
            {editable ? (
              <input
                type="text"
                value={termsTitle}
                onChange={(e) => setTermsTitle(e.target.value)}
                className={`${inlineInputCls} font-bold text-slate-900 text-[11px]`}
              />
            ) : (
              <div className="font-bold text-slate-900 text-[11px]">
                {termsTitle}
              </div>
            )}
            {editable && (
              <button
                type="button"
                onClick={() => setTermsItems((prev) => [...prev, ""])}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50 shrink-0"
              >
                <Plus className="h-3 w-3" />
                Add Clause
              </button>
            )}
          </div>

          {editable ? (
            <input
              type="text"
              value={termsIntro}
              onChange={(e) => setTermsIntro(e.target.value)}
              className={`${inlineInputCls} mb-1.5`}
            />
          ) : (
            <p className="mb-1.5">{termsIntro}</p>
          )}

          <ol className="list-decimal pl-5 space-y-1">
            {termsItems.map((item, idx) => (
              <li key={idx}>
                {editable ? (
                  <div className="flex items-start gap-1">
                    <textarea
                      rows={1}
                      value={item}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTermsItems((prev) =>
                          prev.map((t, i) => (i === idx ? val : t))
                        );
                      }}
                      className={`${inlineInputCls} resize-y min-h-[22px]`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTermsItems((prev) =>
                          prev.length > 1
                            ? prev.filter((_, i) => i !== idx)
                            : prev
                        )
                      }
                      disabled={termsItems.length <= 1}
                      title="Remove clause"
                      className="no-print mt-1 p-0.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  item
                )}
              </li>
            ))}
          </ol>
        </div>

        {/* Signature Block */}
        {includeSignature && (
          <div className="grid grid-cols-2 gap-8 pt-4 pb-2 text-[10.5px]">
            <div className="text-center space-y-1">
              <div className="h-9 border-b border-dotted border-slate-700 mx-6" />
              {editable ? (
                <>
                  <input
                    type="text"
                    value={leftSignerLabel}
                    onChange={(e) => setLeftSignerLabel(e.target.value)}
                    className={`${inlineInputCls} text-center font-semibold text-slate-800`}
                  />
                  <input
                    type="text"
                    value={leftDateLine}
                    onChange={(e) => setLeftDateLine(e.target.value)}
                    className={`${inlineInputCls} text-center text-slate-600`}
                  />
                </>
              ) : (
                <>
                  <div className="font-semibold text-slate-800">
                    {leftSignerLabel}
                  </div>
                  <div className="text-slate-600">{leftDateLine}</div>
                </>
              )}
            </div>
            <div className="text-center space-y-1">
              <div className="h-9 border-b border-dotted border-slate-700 mx-6" />
              {editable ? (
                <>
                  <input
                    type="text"
                    value={rightSignerLabel}
                    onChange={(e) => setRightSignerLabel(e.target.value)}
                    className={`${inlineInputCls} text-center font-semibold text-slate-800`}
                  />
                  <input
                    type="text"
                    value={rightDateLine}
                    onChange={(e) => setRightDateLine(e.target.value)}
                    className={`${inlineInputCls} text-center text-slate-600`}
                  />
                </>
              ) : (
                <>
                  <div className="font-semibold text-slate-800">
                    {rightSignerLabel}
                  </div>
                  <div className="text-slate-600">{rightDateLine}</div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={
          isBorrow ? "Asset Borrowing Form (PDF)" : "Asset Return Form (PDF)"
        }
        subtitle={`${user.employee_code} · ${user.full_name} (${assets.length} item${assets.length === 1 ? "" : "s"})`}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="no-print surface-subtle p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-700 mr-1">
                  Form Type:
                </span>
                {(
                  [
                    { value: "BORROW", label: "Borrow Form" },
                    { value: "RETURN", label: "Return Form" },
                  ] as Array<{ value: PdfFormMode; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handleModeSwitch(item.value)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${formMode === item.value
                      ? "bg-slate-900 border-slate-900 text-white shadow-sm"
                      : "bg-white border-slate-300/90 text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    initForMode(formMode, includeLicenses, issuerName)
                  }
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                  title="Reset edited fields to default"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                {onOpenUpload && (
                  <button
                    type="button"
                    onClick={() => onOpenUpload(formMode)}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200/80">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {isBorrow ? "Borrowing Date" : "Return Date"}
                </label>
                <input
                  type="date"
                  value={formDateIso}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="input-dark py-1.5 text-xs font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDepreciation}
                  onChange={(e) => setIncludeDepreciation(e.target.checked)}
                />
                Include Depreciation
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLicenses}
                  onChange={(e) =>
                    handleToggleIncludeLicenses(e.target.checked)
                  }
                />
                {isBorrow
                  ? "Include Licenses (Sec 3)"
                  : "Include Revoked Licenses (Sec 3)"}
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
              Tip: Click directly on any text, table cell, checkbox, or signature label below to edit before printing or saving as PDF.
            </p>
          </div>

          {/* Live Editable A4 Preview */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-slate-100/70 p-4">
            {renderDocumentSheet(true)}
          </div>
        </div>
      </Modal>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="a4-doc-print-root">{renderDocumentSheet(false)}</div>,
          document.body
        )}
    </>
  );
}
