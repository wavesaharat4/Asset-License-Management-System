import { NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireAdmin, requireAuth } from "@/lib/auth";
import type { HardwareAssetRecord } from "@/types/itam";

const createHardwareSchema = z.object({
  asset_tag: z.string().trim().min(2, "Asset Tag is required").max(50),
  name: z.string().trim().min(2, "Asset name is required").max(150),
  category_id: z.string().uuid("Please select a category"),
  serial_number: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .or(z.literal("")),
  specifications: z.record(z.string(), z.string()).default({}),
  lifecycle_status: z
    .enum(["IN_STOCK", "IN_USE", "MAINTENANCE", "RETIRED"])
    .default("IN_STOCK"),
  location: z.string().trim().min(1, "Location is required").max(150),
  assigned_to_user_id: z.string().uuid().optional().nullable(),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  purchase_cost: z.coerce.number().min(0).default(0),
  useful_life_years: z.coerce.number().int().min(1).max(50).optional(),
  salvage_value: z.coerce.number().min(0).default(1),
  warranty_expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  image_url: z.string().trim().max(500).optional().nullable().or(z.literal("")),
  notes: z.string().max(2000).optional().nullable(),
});

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const categoryId = searchParams.get("categoryId")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const warrantyStatus = searchParams.get("warrantyStatus")?.trim() || "";
  const department = searchParams.get("department")?.trim() || "";
  const rawAssetGroup = searchParams.get("assetGroup")?.trim() || "HARDWARE";
  const assetGroup =
    rawAssetGroup === "OFFICE_ASSET" || rawAssetGroup === "ALL"
      ? rawAssetGroup
      : "HARDWARE";
  const includeDeleted =
    auth.user.role === "ADMIN" &&
    searchParams.get("includeDeleted") === "true";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!includeDeleted) {
    conditions.push("h.is_deleted = FALSE");
  }

  if (assetGroup === "HARDWARE" || assetGroup === "OFFICE_ASSET") {
    params.push(assetGroup);
    conditions.push(`c.type = $${params.length}`);
  }

  // USER role can only list their own assigned hardware
  if (auth.user.role === "USER") {
    params.push(auth.user.id);
    conditions.push(`h.assigned_to_user_id = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(`(
      h.asset_tag ILIKE $${idx}
      OR h.name ILIKE $${idx}
      OR COALESCE(h.serial_number, '') ILIKE $${idx}
      OR h.location ILIKE $${idx}
      OR COALESCE(u.full_name, '') ILIKE $${idx}
      OR h.specifications::text ILIKE $${idx}
    )`);
  }

  if (categoryId) {
    params.push(categoryId);
    conditions.push(`h.category_id = $${params.length}`);
  }

  if (status) {
    params.push(status);
    conditions.push(`h.lifecycle_status = $${params.length}`);
  }

  if (department) {
    params.push(department);
    conditions.push(`u.department = $${params.length}`);
  }

  if (warrantyStatus === "expiring_30") {
    conditions.push(
      `h.warranty_expiry_date IS NOT NULL AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) BETWEEN 0 AND 30`
    );
  } else if (warrantyStatus === "expired") {
    conditions.push(
      `h.warranty_expiry_date IS NOT NULL AND h.warranty_expiry_date < (NOW() AT TIME ZONE 'Asia/Bangkok')::date`
    );
  } else if (warrantyStatus === "risk") {
    conditions.push(
      `h.warranty_expiry_date IS NOT NULL AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) <= 30`
    );
  } else if (warrantyStatus === "valid") {
    conditions.push(
      `h.warranty_expiry_date IS NOT NULL AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) > 30`
    );
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const summaryParams: unknown[] = [];
  const summaryConditions = ["h.is_deleted = FALSE"];
  if (assetGroup === "HARDWARE" || assetGroup === "OFFICE_ASSET") {
    summaryParams.push(assetGroup);
    summaryConditions.push(`c.type = $${summaryParams.length}`);
  }
  if (auth.user.role === "USER") {
    summaryParams.push(auth.user.id);
    summaryConditions.push(`h.assigned_to_user_id = $${summaryParams.length}`);
  }

  const [res, summaryRes] = await Promise.all([
    query<HardwareAssetRecord>(
      `SELECT
         h.*,
         c.name AS category_name,
         c.type AS category_type,
         u.full_name AS holder_name,
         u.email AS holder_email,
         u.department AS holder_department,
         CASE
           WHEN h.warranty_expiry_date IS NULL THEN NULL
           ELSE (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int
         END AS days_until_warranty_expiry
       FROM hardware_assets h
       JOIN categories c ON c.id = h.category_id
       LEFT JOIN users u ON u.id = h.assigned_to_user_id
       ${whereSql}
       ORDER BY h.is_deleted ASC, h.created_at DESC`,
      params
    ),
    query<{
      total_active: number;
      in_use: number;
      in_stock: number;
      maintenance: number;
      warranty_risk: number;
    }>(
      `SELECT
         COUNT(*)::int AS total_active,
         COUNT(*) FILTER (WHERE h.lifecycle_status = 'IN_USE')::int AS in_use,
         COUNT(*) FILTER (WHERE h.lifecycle_status = 'IN_STOCK')::int AS in_stock,
         COUNT(*) FILTER (WHERE h.lifecycle_status = 'MAINTENANCE')::int AS maintenance,
         COUNT(*) FILTER (
           WHERE h.warranty_expiry_date IS NOT NULL
             AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) <= 30
         )::int AS warranty_risk
       FROM hardware_assets h
       JOIN categories c ON c.id = h.category_id
       WHERE ${summaryConditions.join(" AND ")}`,
      summaryParams
    ),
  ]);

  const s = summaryRes.rows[0];
  const summary = {
    totalActive: s?.total_active ?? 0,
    inUse: s?.in_use ?? 0,
    inStock: s?.in_stock ?? 0,
    maintenance: s?.maintenance ?? 0,
    warrantyRisk: s?.warranty_risk ?? 0,
  };

  return NextResponse.json({ assets: res.rows, summary });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createHardwareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid hardware data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const warrantyDate = d.warranty_expiry_date || null;
    let lifecycleStatus = d.lifecycle_status;
    let holderId = d.assigned_to_user_id || null;
    if (lifecycleStatus === "IN_STOCK" && holderId) {
      lifecycleStatus = "IN_USE";
    } else if (lifecycleStatus === "RETIRED") {
      holderId = null;
    }
    const cleanSerial = d.serial_number?.trim() || null;

    const catRes = await query<{ type: string }>(
      `SELECT type FROM categories WHERE id = $1`,
      [d.category_id]
    );
    if (catRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Selected category not found" },
        { status: 404 }
      );
    }
    if (catRes.rows[0].type === "HARDWARE" && (!cleanSerial || cleanSerial.length < 2)) {
      return NextResponse.json(
        { error: "Serial Number is required for hardware assets" },
        { status: 400 }
      );
    }

    const defaultLife = catRes.rows[0].type === "OFFICE_ASSET" ? 5 : 3;
    const usefulLifeYears = d.useful_life_years ?? defaultLife;
    const salvageValue = d.salvage_value ?? 1;

    const created = await withTransaction(async (client) => {
      const ins = await client.query<HardwareAssetRecord>(
        `INSERT INTO hardware_assets (
           asset_tag, name, category_id, serial_number, specifications,
           lifecycle_status, location, assigned_to_user_id, purchase_date,
           purchase_cost, useful_life_years, salvage_value, warranty_expiry_date, image_url, notes
         ) VALUES (
           $1, $2, $3, $4, $5::jsonb,
           $6, $7, $8, $9,
           $10, $11, $12, $13, $14, $15
         ) RETURNING *`,
        [
          d.asset_tag,
          d.name,
          d.category_id,
          cleanSerial,
          JSON.stringify(d.specifications),
          lifecycleStatus,
          d.location,
          holderId,
          d.purchase_date,
          d.purchase_cost,
          usefulLifeYears,
          salvageValue,
          warrantyDate,
          d.image_url?.trim() || null,
          d.notes || null,
        ]
      );

      const asset = ins.rows[0];
      await client.query(
        `INSERT INTO hardware_logs (
           hardware_id, action_type, previous_status, new_status,
           holder_user_id, actor_user_id, notes
         ) VALUES ($1, 'CREATED', NULL, $2, $3, $4, $5)`,
        [
          asset.id,
          asset.lifecycle_status,
          holderId,
          auth.user.id,
          d.notes || `Registered new asset (${asset.asset_tag})`,
        ]
      );

      return asset;
    });

    return NextResponse.json({ asset: created }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "Asset Tag or Serial Number already exists" },
        { status: 409 }
      );
    }
    console.error("Create hardware error:", err);
    return NextResponse.json(
      { error: "Failed to register hardware asset" },
      { status: 500 }
    );
  }
}
