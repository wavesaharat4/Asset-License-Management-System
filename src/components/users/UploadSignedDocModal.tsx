"use client";

import { useEffect, useState } from "react";
import { FileUp } from "lucide-react";
import type { AssetDocumentType, UserRecord } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { showError, showSuccess } from "@/lib/swal";

interface UploadSignedDocModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded: () => void;
  user: UserRecord;
  defaultDocType?: AssetDocumentType;
  defaultAssetSummary?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildDefaultTitle(docType: AssetDocumentType, fullName: string): string {
  const dateStr = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
  const label =
    docType === "BORROW_FORM"
      ? "ใบยืมอุปกรณ์"
      : docType === "RETURN_FORM"
        ? "ใบคืนอุปกรณ์"
        : docType === "BORROW_RETURN_FORM"
          ? "ใบยืม-คืนอุปกรณ์"
          : "เอกสารแนบ";
  return `${label} - ${fullName} (${dateStr})`;
}

export function UploadSignedDocModal({
  open,
  onClose,
  onUploaded,
  user,
  defaultDocType = "BORROW_RETURN_FORM",
  defaultAssetSummary = "",
}: UploadSignedDocModalProps) {
  const [docType, setDocType] = useState<AssetDocumentType>(defaultDocType);
  const [title, setTitle] = useState("");
  const [assetSummary, setAssetSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDocType(defaultDocType);
    setTitle(buildDefaultTitle(defaultDocType, user.full_name));
    setAssetSummary(defaultAssetSummary);
    setNotes("");
    setFile(null);
    setError(null);
  }, [open, defaultDocType, defaultAssetSummary, user.full_name]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("กรุณาเลือกไฟล์ PDF หรือรูปภาพที่เซ็นแล้ว");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("doc_type", docType);
      fd.append("title", title.trim() || file.name);
      if (assetSummary.trim()) fd.append("asset_summary", assetSummary.trim());
      if (notes.trim()) fd.append("notes", notes.trim());
      fd.append("file", file);

      const res = await fetch(`/api/users/${user.id}/documents`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "อัปโหลดเอกสารไม่สำเร็จ");
      }

      onUploaded();
      onClose();
      await showSuccess("อัปโหลดเอกสารสำเร็จ", file.name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "เกิดข้อผิดพลาด";
      setError(msg);
      await showError("อัปโหลดเอกสารไม่สำเร็จ", msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload Signed Document (แนบเอกสารที่เซ็นแล้ว)"
      subtitle={`${user.employee_code} · ${user.full_name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Document Type <span className="text-rose-500">*</span>
          </label>
          <select
            required
            value={docType}
            onChange={(e) => {
              const next = e.target.value as AssetDocumentType;
              setDocType(next);
              setTitle(buildDefaultTitle(next, user.full_name));
            }}
            className="input-dark"
          >
            <option value="BORROW_RETURN_FORM">
              Asset Borrowing &amp; Return Form (ใบยืม-คืน)
            </option>
            <option value="BORROW_FORM">Borrow Form (ใบเบิกยืมอุปกรณ์)</option>
            <option value="RETURN_FORM">Return Form (ใบส่งคืนอุปกรณ์)</option>
            <option value="OTHER">Other Document (เอกสารอื่นๆ)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Document Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="ชื่อเอกสาร"
            className="input-dark"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Related Assets Summary (รายการอุปกรณ์อ้างอิง)
          </label>
          <input
            type="text"
            value={assetSummary}
            onChange={(e) => setAssetSummary(e.target.value)}
            placeholder="เช่น AST-001 Asus VivoBook, AST-002 ..."
            className="input-dark"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Signed File (PDF / JPG / PNG / WebP, สูงสุด 15 MB){" "}
            <span className="text-rose-500">*</span>
          </label>
          <input
            type="file"
            required
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const picked = e.target.files?.[0] || null;
              setFile(picked);
            }}
            className="input-dark file:mr-3 file:rounded-lg file:border-0 file:bg-sky-100/90 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-sky-800 hover:file:bg-sky-200/90 cursor-pointer"
          />
          {file && (
            <div className="mt-1.5 text-xs text-sky-700 font-medium">
              Selected: {file.name} ({formatFileSize(file.size)})
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
            className="input-dark"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/75">
          <span className="text-xs text-slate-600">
            <span className="text-rose-500">*</span> จำเป็นต้องกรอก
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              <FileUp className="h-4 w-4" />
              {saving ? "Uploading..." : "Upload Document"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
