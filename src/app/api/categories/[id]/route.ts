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
    `SELECT id, name, type, description, spec_template, created_at FROM categories WHERE id = $1`,
    [id]
  );
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "ไม่พบหมวดหมู่" }, { status: 404 });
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
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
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
       WHERE id = $1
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
      return NextResponse.json({ error: "ไม่พบหมวดหมู่" }, { status: 404 });
    }
    return NextResponse.json({ category: res.rows[0] });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "ชื่อหมวดหมู่นี้มีอยู่แล้ว" },
        { status: 409 }
      );
    }
    console.error("Update category error:", err);
    return NextResponse.json({ error: "ไม่สามารถอัปเดตหมวดหมู่ได้" }, { status: 500 });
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
    const res = await query<{ id: string }>(
      `DELETE FROM categories WHERE id = $1 RETURNING id`,
      [id]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "ไม่พบหมวดหมู่" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23503") {
      return NextResponse.json(
        { error: "ไม่สามารถลบหมวดหมู่นี้ได้ เนื่องจากมีทรัพย์สินหรือไลเซนส์อ้างอิงอยู่" },
        { status: 409 }
      );
    }
    console.error("Delete category error:", err);
    return NextResponse.json({ error: "ไม่สามารถลบหมวดหมู่ได้" }, { status: 500 });
  }
}
