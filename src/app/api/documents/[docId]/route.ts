import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";
import { deleteStoredDocument, readStoredDocument } from "@/lib/storage";
import { isValidUuid } from "@/lib/utils";
import type { AssetDocumentRecord } from "@/types/itam";

export async function GET(
  request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { docId } = await context.params;
  if (!isValidUuid(docId)) {
    return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
  }

  const res = await query<AssetDocumentRecord>(
    "SELECT * FROM asset_documents WHERE id = $1",
    [docId]
  );
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const doc = res.rows[0];
  if (auth.user.role !== "ADMIN" && auth.user.id !== doc.user_id) {
    return NextResponse.json(
      { error: "Forbidden: You do not have permission to view this document" },
      { status: 403 }
    );
  }

  let buffer: Buffer;
  try {
    buffer = await readStoredDocument(doc.storage_key);
  } catch {
    return NextResponse.json(
      { error: "Document file not found on server" },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const disposition =
    searchParams.get("download") === "1" ? "attachment" : "inline";
  const encoded = encodeURIComponent(doc.file_name);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": doc.mime_type,
      "Content-Disposition": `${disposition}; filename="document"; filename*=UTF-8''${encoded}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { docId } = await context.params;
  if (!isValidUuid(docId)) {
    return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
  }

  const deleted = await query<{ storage_key: string }>(
    "DELETE FROM asset_documents WHERE id = $1 RETURNING storage_key",
    [docId]
  );

  if (deleted.rows.length === 0) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  await deleteStoredDocument(deleted.rows[0].storage_key);
  return NextResponse.json({ ok: true });
}
