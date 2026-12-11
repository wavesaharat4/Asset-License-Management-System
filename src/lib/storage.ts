import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const DOCUMENTS_DIR = path.join(process.cwd(), "storage", "uploads", "documents");
const ASSET_IMAGES_DIR = path.join(process.cwd(), "storage", "uploads", "assets");

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_ASSET_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_IMAGE_MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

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
    throw new Error("No file provided or file is empty (0 bytes)");
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error("File exceeds the 15 MB size limit");
  }

  const ext = ALLOWED_MIME_EXT[file.type];
  if (!ext) {
    throw new Error(
      "Only PDF (.pdf) and image files (.jpg, .png, .webp) are supported"
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  if (file.type === "application/pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new Error("Invalid PDF file (missing %PDF- signature)");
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

/**
 * Validates and persists an uploaded asset photo (.jpg, .png, .webp) to local storage.
 */
export async function saveUploadedAssetImage(
  file: File
): Promise<{ storageKey: string; mimeType: string; fileSize: number }> {
  if (!file || file.size <= 0) {
    throw new Error("No image file provided or file is empty (0 bytes)");
  }
  if (file.size > MAX_ASSET_IMAGE_BYTES) {
    throw new Error("Image file exceeds the 8 MB size limit");
  }

  const ext = ALLOWED_IMAGE_MIME_EXT[file.type];
  if (!ext) {
    throw new Error("Only .jpg, .png, and .webp image files are supported");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.mkdir(ASSET_IMAGES_DIR, { recursive: true });

  const storageKey = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.join(ASSET_IMAGES_DIR, storageKey);
  await fs.writeFile(targetPath, buffer);

  return {
    storageKey,
    mimeType: file.type,
    fileSize: buffer.length,
  };
}

/**
 * Reads a stored asset image safely from local disk using basename sanitization.
 */
export async function readStoredAssetImage(
  storageKey: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  const safeKey = path.basename(storageKey);
  const ext = path.extname(safeKey).toLowerCase();
  const mimeMap: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };
  const mimeType = mimeMap[ext];
  if (!mimeType) {
    throw new Error("Unsupported image extension");
  }
  const filePath = path.join(ASSET_IMAGES_DIR, safeKey);
  const buffer = await fs.readFile(filePath);
  return { buffer, mimeType };
}
