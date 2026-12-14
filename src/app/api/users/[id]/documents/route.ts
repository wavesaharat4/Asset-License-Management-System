import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { query, withTransaction } from "@/lib/db";
import { saveUploadedDocument } from "@/lib/storage";
import { isValidUuid } from "@/lib/utils";
import type {
  AssetDocumentLinkedAsset,
  AssetDocumentRecord,
  AssetDocumentType,
} from "@/types/itam";

const VALID_DOC_TYPES = new Set<AssetDocumentType>([
  "BORROW_RETURN_FORM",
  "BORROW_FORM",
  "RETURN_FORM",
  "OTHER",
]);

function parseHardwareIds(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique = new Set<string>();
    for (const item of parsed) {
      if (typeof item === "string" && isValidUuid(item)) {
        unique.add(item);
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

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
      {
        error:
          "Forbidden: You do not have permission to access this user's documents",
      },
      { status: 403 }
    );
  }

  const res = await query<AssetDocumentRecord>(
    `SELECT
       d.*,
       u.full_name AS uploaded_by_name,
       COALESCE(
         (
           SELECT json_agg(
             json_build_object('id', h.id, 'asset_tag', h.asset_tag, 'name', h.name)
             ORDER BY h.asset_tag ASC
           )
           FROM asset_document_items adi
           JOIN hardware_assets h ON h.id = adi.hardware_id
           WHERE adi.document_id = d.id
         ),
         '[]'::json
       ) AS linked_assets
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

    const rawDocType = String(formData.get("doc_type") || "BORROW_FORM").trim();
    if (!VALID_DOC_TYPES.has(rawDocType as AssetDocumentType)) {
      return NextResponse.json(
        { error: "Invalid document type" },
        { status: 400 }
      );
    }
    const docType = rawDocType as AssetDocumentType;

    const rawTitle = String(formData.get("title") || "").trim();
    const fallbackTitle =
      path.parse(fileEntry.name || "document").name || "Document";
    const title = (rawTitle || fallbackTitle).slice(0, 200);

    const hardwareIds = parseHardwareIds(formData.get("hardware_ids"));

    const rawNotes = formData.get("notes");
    const notes =
      typeof rawNotes === "string" && rawNotes.trim() ? rawNotes.trim() : null;

    const saved = await saveUploadedDocument(fileEntry);

    const { doc, linkedAssets } = await withTransaction(async (client) => {
      const inserted = await client.query<AssetDocumentRecord>(
        `INSERT INTO asset_documents (
           user_id, doc_type, title,
           file_name, storage_key, mime_type, file_size,
           notes, uploaded_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          id,
          docType,
          title,
          saved.fileName,
          saved.storageKey,
          saved.mimeType,
          saved.fileSize,
          notes,
          auth.user.id,
        ]
      );

      const createdDoc = inserted.rows[0];
      let linked: AssetDocumentLinkedAsset[] = [];

      if (hardwareIds.length > 0) {
        const validHw = await client.query<AssetDocumentLinkedAsset>(
          `SELECT id, asset_tag, name
           FROM hardware_assets
           WHERE id = ANY($1::uuid[])
           ORDER BY asset_tag ASC`,
          [hardwareIds]
        );
        linked = validHw.rows;

        if (linked.length > 0) {
          await client.query(
            `INSERT INTO asset_document_items (document_id, hardware_id)
             SELECT $1, unnest($2::uuid[])
             ON CONFLICT DO NOTHING`,
            [createdDoc.id, linked.map((h) => h.id)]
          );
        }
      }

      return { doc: createdDoc, linkedAssets: linked };
    });

    return NextResponse.json(
      {
        document: {
          ...doc,
          uploaded_by_name: auth.user.full_name,
          linked_assets: linkedAssets,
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
