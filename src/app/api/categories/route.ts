import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin, requireAuth } from "@/lib/auth";
import type { CategoryRecord } from "@/types/itam";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(100),
  type: z.enum(["HARDWARE", "SOFTWARE", "OFFICE_ASSET"]),
  description: z.string().trim().max(500).optional().nullable(),
  spec_template: z.array(z.string().trim().min(1)).default([]),
});

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");

  const params: unknown[] = [];
  const conditions = ["is_deleted = FALSE"];
  if (type === "HARDWARE" || type === "SOFTWARE" || type === "OFFICE_ASSET") {
    params.push(type);
    conditions.push(`type = $${params.length}`);
  }
  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const res = await query<CategoryRecord>(
    `SELECT id, name, type, description, spec_template, created_at
     FROM categories
     ${whereClause}
     ORDER BY type ASC, name ASC`,
    params
  );

  return NextResponse.json({ categories: res.rows });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const uniqueSpecs = Array.from(new Set(d.spec_template));

    const res = await query<CategoryRecord>(
      `INSERT INTO categories (name, type, description, spec_template)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING id, name, type, description, spec_template, created_at`,
      [d.name, d.type, d.description || null, JSON.stringify(uniqueSpecs)]
    );

    return NextResponse.json({ category: res.rows[0] }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "A category with this name already exists" },
        { status: 409 }
      );
    }
    console.error("Create category error:", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
