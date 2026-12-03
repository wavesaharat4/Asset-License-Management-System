import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const DOCUMENTS_DIR = path.join(process.cwd(), "storage", "uploads", "documents");

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_MIME_EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export interface SavedDocumentFile {
  storageKey: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

/**
 * Validates and persists an uploaded PDF or image document to local storage.
 */
export async function saveUploadedDocument(
  file: File
): Promise<SavedDocumentFile> {
  if (!file || file.size <= 0) {
    throw new Error("ไม่พบข้อมูลไฟล์ หรือไฟล์มีขนาด 0 ไบต์");
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error("ไฟล์มีขนาดใหญ่เกิน 15 MB");
  }

  const ext = ALLOWED_MIME_EXT[file.type];
  if (!ext) {
    throw new Error(
      "รองรับเฉพาะไฟล์ PDF (.pdf) หรือรูปภาพ (.jpg, .png, .webp) เท่านั้น"
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  if (file.type === "application/pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new Error("ไฟล์ PDF ไม่ถูกต้อง (Magic bytes ไม่ใช่ %PDF-)");
    }
  }

  await fs.mkdir(DOCUMENTS_DIR, { recursive: true });

  const storageKey = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.join(DOCUMENTS_DIR, storageKey);
  await fs.writeFile(targetPath, buffer);

  return {
    storageKey,
    fileName: path.basename(file.name || `document${ext}`),
    mimeType: file.type,
    fileSize: buffer.length,
  };
}

/**
 * Reads a stored document safely from local disk using basename sanitization.
 */
export async function readStoredDocument(storageKey: string): Promise<Buffer> {
  const safeKey = path.basename(storageKey);
  const filePath = path.join(DOCUMENTS_DIR, safeKey);
  return fs.readFile(filePath);
}

/**
 * Deletes a stored document file if it exists (ignores missing file).
 */
export async function deleteStoredDocument(storageKey: string): Promise<void> {
  const safeKey = path.basename(storageKey);
  const filePath = path.join(DOCUMENTS_DIR, safeKey);
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
}
