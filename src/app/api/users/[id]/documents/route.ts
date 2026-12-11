import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";
import { saveUploadedDocument } from "@/lib/storage";
import { isValidUuid } from "@/lib/utils";
import type { AssetDocumentRecord, AssetDocumentType } from "@/types/itam";

const VALID_DOC_TYPES = new Set<AssetDocumentType>([
  "BORROW_RETURN_FORM",
  "BORROW_FORM",
  "RETURN_FORM",
  "OTHER",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  if (auth.user.role !== "ADMIN" && auth.user.id !== id) {
    return NextResponse.json(
      { error: "Forbidden: You do not have permission to access this user's documents" },
      { status: 403 }
    );
  }

  const res = await query<AssetDocumentRecord>(
    `SELECT
       d.*,
       u.full_name AS uploaded_by_name
     FROM asset_documents d
     LEFT JOIN users u ON u.id = d.uploaded_by
     WHERE d.user_id = $1
     ORDER BY d.created_at DESC`,
    [id]
  );

  return NextResponse.json({ documents: res.rows });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const userCheck = await query<{ id: string }>(
    "SELECT id FROM users WHERE id = $1",
    [id]
  );
  if (userCheck.rows.length === 0) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  try {
    const formData = await request.formData();
    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Please select a document file to upload" },
        { status: 400 }
      );
    }

    const rawDocType = String(formData.get("doc_type") || "BORROW_RETURN_FORM").trim();
    if (!VALID_DOC_TYPES.has(rawDocType as AssetDocumentType)) {
      return NextResponse.json(
        { error: "Invalid document type" },
        { status: 400 }
      );
    }
    const docType = rawDocType as AssetDocumentType;

    const rawTitle = String(formData.get("title") || "").trim();
    const fallbackTitle = path.parse(fileEntry.name || "document").name || "Document";
    const title = (rawTitle || fallbackTitle).slice(0, 200);

    const rawSummary = formData.get("asset_summary");
    const assetSummary =
      typeof rawSummary === "string" && rawSummary.trim()
        ? rawSummary.trim()
        : null;

    const rawNotes = formData.get("notes");
    const notes =
      typeof rawNotes === "string" && rawNotes.trim() ? rawNotes.trim() : null;

    const saved = await saveUploadedDocument(fileEntry);

    const inserted = await query<AssetDocumentRecord>(
      `INSERT INTO asset_documents (
         user_id, doc_type, title, asset_summary,
         file_name, storage_key, mime_type, file_size,
         notes, uploaded_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        id,
        docType,
        title,
        assetSummary,
        saved.fileName,
        saved.storageKey,
        saved.mimeType,
        saved.fileSize,
        notes,
        auth.user.id,
      ]
    );

    return NextResponse.json(
      {
        document: {
          ...inserted.rows[0],
          uploaded_by_name: auth.user.full_name,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to upload document";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
