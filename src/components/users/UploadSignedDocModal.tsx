"use client";

import { useEffect, useState } from "react";
import { FileUp } from "lucide-react";
import type {
  AssetDocumentType,
  HardwareAssetRecord,
  UserRecord,
} from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { showError, showSuccess } from "@/lib/swal";

interface UploadSignedDocModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded: () => void;
  user: UserRecord;
  defaultDocType?: AssetDocumentType;
  availableAssets?: HardwareAssetRecord[];
  defaultSelectedAssetIds?: string[];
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
      ? "Asset Borrow Form"
      : docType === "RETURN_FORM"
        ? "Asset Return Form"
        : "Attachment";
  return `${label} - ${fullName} (${dateStr})`;
}

export function UploadSignedDocModal({
  open,
  onClose,
  onUploaded,
  user,
  defaultDocType = "BORROW_FORM",
  availableAssets = [],
  defaultSelectedAssetIds = [],
}: UploadSignedDocModalProps) {
  const [docType, setDocType] = useState<AssetDocumentType>(defaultDocType);
  const [title, setTitle] = useState("");
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const normalizedType: AssetDocumentType =
      defaultDocType === "BORROW_RETURN_FORM" ? "BORROW_FORM" : defaultDocType;
    setDocType(normalizedType);
    setTitle(buildDefaultTitle(normalizedType, user.full_name));
    setSelectedAssetIds(defaultSelectedAssetIds);
    setNotes("");
    setFile(null);
    setError(null);
  }, [open, defaultDocType, defaultSelectedAssetIds, user.full_name]);

  function toggleAssetId(assetId: string) {
    setSelectedAssetIds((prev) =>
      prev.includes(assetId)
        ? prev.filter((id) => id !== assetId)
        : [...prev, assetId]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a signed PDF or image file");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("doc_type", docType);
      fd.append("title", title.trim() || file.name);
      if (selectedAssetIds.length > 0) {
        fd.append("hardware_ids", JSON.stringify(selectedAssetIds));
      }
      if (notes.trim()) fd.append("notes", notes.trim());
      fd.append("file", file);

      const res = await fetch(`/api/users/${user.id}/documents`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload document");
      }

      onUploaded();
      onClose();
      await showSuccess("Document uploaded successfully", file.name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Upload Failed", msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload Signed Document"
      subtitle={`${user.employee_code} · ${user.full_name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 px-3 py-2 text-xs text-rose-700">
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
            <option value="BORROW_FORM">Borrow Form</option>
            <option value="RETURN_FORM">Return Form</option>
            <option value="OTHER">Other Document</option>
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
            placeholder="Document title"
            className="input-dark"
          />
        </div>

        {availableAssets.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">
                Linked Assets ({selectedAssetIds.length} selected)
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedAssetIds(availableAssets.map((a) => a.id))
                  }
                  className="text-sky-700 hover:underline font-medium"
                >
                  Select all
                </button>
                {selectedAssetIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedAssetIds([])}
                    className="text-slate-500 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-300/85 bg-slate-50/70 divide-y divide-slate-200/70">
              {availableAssets.map((asset) => {
                const checked = selectedAssetIds.includes(asset.id);
                return (
                  <label
                    key={asset.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-white transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAssetId(asset.id)}
                      className="rounded border-slate-300"
                    />
                    <span className="font-mono font-semibold text-sky-700 shrink-0">
                      {asset.asset_tag}
                    </span>
                    <span className="text-slate-800 truncate">{asset.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Signed File (PDF / JPG / PNG / WebP, max 15 MB){" "}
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
            placeholder="Additional notes (optional)"
            className="input-dark"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/80">
          <span className="text-xs text-slate-600">
            <span className="text-rose-500">*</span> Required fields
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
