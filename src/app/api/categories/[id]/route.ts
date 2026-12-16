import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import type { CategoryRecord } from "@/types/itam";

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  type: z.enum(["HARDWARE", "SOFTWARE", "OFFICE_ASSET"]).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  spec_template: z.array(z.string().trim().min(1)).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  const res = await query<CategoryRecord>(
    `SELECT id, name, type, description, spec_template, created_at FROM categories WHERE id = $1 AND is_deleted = FALSE`,
    [id]
  );
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }
  return NextResponse.json({ category: res.rows[0] });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const specJson = d.spec_template
      ? JSON.stringify(Array.from(new Set(d.spec_template)))
      : null;

    const res = await query<CategoryRecord>(
      `UPDATE categories SET
         name = COALESCE($2, name),
         type = COALESCE($3, type),
         description = CASE WHEN $4::boolean THEN $5 ELSE description END,
         spec_template = COALESCE($6::jsonb, spec_template)
       WHERE id = $1 AND is_deleted = FALSE
       RETURNING id, name, type, description, spec_template, created_at`,
      [
        id,
        d.name ?? null,
        d.type ?? null,
        d.description !== undefined,
        d.description ?? null,
        specJson,
      ]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    return NextResponse.json({ category: res.rows[0] });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "A category with this name already exists" },
        { status: 409 }
      );
    }
    console.error("Update category error:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  try {
    const inUseRes = await query<{ hw_count: number; lic_count: number }>(
      `SELECT
         (SELECT COUNT(*)::int FROM hardware_assets WHERE category_id = $1 AND is_deleted = FALSE) AS hw_count,
         (SELECT COUNT(*)::int FROM software_licenses WHERE category_id = $1 AND is_deleted = FALSE) AS lic_count`,
      [id]
    );
    const { hw_count, lic_count } = inUseRes.rows[0] ?? { hw_count: 0, lic_count: 0 };
    if (hw_count > 0 || lic_count > 0) {
      return NextResponse.json(
        { error: "Cannot delete this category because active assets or licenses still reference it" },
        { status: 409 }
      );
    }

    const res = await query<{ id: string }>(
      `UPDATE categories
       SET is_deleted = TRUE, deleted_at = NOW()
       WHERE id = $1 AND is_deleted = FALSE
       RETURNING id`,
      [id]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23503") {
      return NextResponse.json(
        { error: "Cannot delete this category because assets or licenses still reference it" },
        { status: 409 }
      );
    }
    console.error("Delete category error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
