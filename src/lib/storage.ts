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

interface SupabaseStorageConfig {
  url: string;
  serviceKey: string;
  bucket: string;
}

function getSupabaseStorageConfig(): SupabaseStorageConfig | null {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || "itam-storage").trim();

  if (!url || !serviceKey) return null;
  return { url, serviceKey, bucket };
}

function buildSupabaseHeaders(
  cfg: SupabaseStorageConfig,
  extra?: Record<string, string>
): Record<string, string> {
  return {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
    ...extra,
  };
}

async function supabaseUpload(
  cfg: SupabaseStorageConfig,
  objectPath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${objectPath}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: buildSupabaseHeaders(cfg, {
      "Content-Type": contentType,
      "x-upsert": "true",
    }),
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
  }
}

async function supabaseDownload(
  cfg: SupabaseStorageConfig,
  objectPath: string
): Promise<Buffer> {
  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${objectPath}`;
  const res = await fetch(endpoint, {
    method: "GET",
    headers: buildSupabaseHeaders(cfg),
    cache: "no-store",
  });

  if (!res.ok) {
    const err = new Error(
      `Supabase Storage download failed (${res.status})`
    ) as NodeJS.ErrnoException;
    if (res.status === 400 || res.status === 404) {
      err.code = "ENOENT";
    }
    throw err;
  }

  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

async function supabaseDelete(
  cfg: SupabaseStorageConfig,
  objectPath: string
): Promise<void> {
  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}`;
  const res = await fetch(endpoint, {
    method: "DELETE",
    headers: buildSupabaseHeaders(cfg, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ prefixes: [objectPath] }),
  });

  if (!res.ok && res.status !== 404) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase Storage delete failed (${res.status}): ${errText}`);
  }
}

/**
 * Validates and persists an uploaded PDF or image document to Supabase Storage
 * (or falls back to local disk when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are unset).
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

  const storageKey = `${crypto.randomUUID()}${ext}`;
  const sb = getSupabaseStorageConfig();

  if (sb) {
    await supabaseUpload(sb, `documents/${storageKey}`, buffer, file.type);
  } else {
    await fs.mkdir(DOCUMENTS_DIR, { recursive: true });
    await fs.writeFile(path.join(DOCUMENTS_DIR, storageKey), buffer);
  }

  return {
    storageKey,
    fileName: path.basename(file.name || `document${ext}`),
    mimeType: file.type,
    fileSize: buffer.length,
  };
}

/**
 * Reads a stored document safely from Supabase Storage (with local fallback).
 */
export async function readStoredDocument(storageKey: string): Promise<Buffer> {
  const safeKey = path.basename(storageKey);
  const sb = getSupabaseStorageConfig();

  if (sb) {
    try {
      return await supabaseDownload(sb, `documents/${safeKey}`);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        // Fallback to local disk for any legacy file not yet migrated
        return fs.readFile(path.join(DOCUMENTS_DIR, safeKey));
      }
      throw err;
    }
  }

  return fs.readFile(path.join(DOCUMENTS_DIR, safeKey));
}

/**
 * Deletes a stored document file if it exists (ignores missing file).
 */
export async function deleteStoredDocument(storageKey: string): Promise<void> {
  const safeKey = path.basename(storageKey);
  const sb = getSupabaseStorageConfig();

  if (sb) {
    await supabaseDelete(sb, `documents/${safeKey}`);
  }

  try {
    await fs.unlink(path.join(DOCUMENTS_DIR, safeKey));
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
}

/**
 * Validates and persists an uploaded asset photo (.jpg, .png, .webp) to Supabase Storage
 * (or falls back to local disk when Supabase env vars are unset).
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
  const storageKey = `${crypto.randomUUID()}${ext}`;
  const sb = getSupabaseStorageConfig();

  if (sb) {
    await supabaseUpload(sb, `assets/${storageKey}`, buffer, file.type);
  } else {
    await fs.mkdir(ASSET_IMAGES_DIR, { recursive: true });
    await fs.writeFile(path.join(ASSET_IMAGES_DIR, storageKey), buffer);
  }

  return {
    storageKey,
    mimeType: file.type,
    fileSize: buffer.length,
  };
}

/**
 * Reads a stored asset image safely from Supabase Storage (with local fallback).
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

  const sb = getSupabaseStorageConfig();
  if (sb) {
    try {
      const buffer = await supabaseDownload(sb, `assets/${safeKey}`);
      return { buffer, mimeType };
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        const buffer = await fs.readFile(path.join(ASSET_IMAGES_DIR, safeKey));
        return { buffer, mimeType };
      }
      throw err;
    }
  }

  const buffer = await fs.readFile(path.join(ASSET_IMAGES_DIR, safeKey));
  return { buffer, mimeType };
}
