import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin, requireAuth } from "@/lib/auth";
import {
  enrichLicenseWithKeys,
  formatLicenseKeys,
  parseLicenseKeys,
} from "@/lib/license-keys";
import type { LicenseAssignmentRecord, SoftwareLicenseRecord } from "@/types/itam";

const createLicenseSchema = z.object({
  license_name: z.string().trim().min(2, "License name is required").max(150),
  category_id: z.string().uuid("Please select a category"),
  vendor: z.string().trim().min(1, "Vendor is required").max(100),
  license_type: z.enum(["SUBSCRIPTION", "PERPETUAL", "OEM", "OPEN_SOURCE"]),
  expiry_mode: z
    .enum(["CONTRACT_DATE", "FIRST_ACTIVATION"])
    .default("CONTRACT_DATE"),
  key_mode: z
    .enum(["IDENTITY_BASED", "VOLUME_KEY", "INDIVIDUAL_KEYS"])
    .default("IDENTITY_BASED"),
  license_key: z.string().max(20000).optional().nullable(),
  total_seats: z.coerce.number().int().min(0, "Total seats must be 0 or greater"),
  validity_days: z.coerce.number().int().min(1).optional().nullable(),
  purchase_cost: z.coerce.number().min(0).default(0),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  status: z.enum(["ACTIVE", "EXPIRED", "REVOKED"]).default("ACTIVE"),
  notes: z.string().max(2000).optional().nullable(),
});

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);

  // If USER role or mine=true, return user's own active license assignments
  if (auth.user.role === "USER" || searchParams.get("mine") === "true") {
    const mineRes = await query<LicenseAssignmentRecord>(
      `SELECT
         la.*,
         sl.license_name,
         sl.vendor,
         sl.license_type,
         sl.expiry_date AS license_expiry_date,
         ha.asset_tag AS hardware_asset_tag,
         ha.name AS hardware_name
       FROM license_assignments la
       JOIN software_licenses sl ON sl.id = la.license_id
       LEFT JOIN hardware_assets ha ON ha.id = la.hardware_id
       WHERE la.user_id = $1 AND la.is_active = TRUE
       ORDER BY la.assigned_at DESC`,
      [auth.user.id]
    );
    return NextResponse.json({ assignments: mineRes.rows });
  }

  const q = searchParams.get("q")?.trim() || "";
  const licenseType = searchParams.get("licenseType")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const categoryId = searchParams.get("categoryId")?.trim() || "";

  const conditions: string[] = ["sl.is_deleted = FALSE"];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(`(
      sl.license_name ILIKE $${idx}
      OR sl.vendor ILIKE $${idx}
      OR COALESCE(sl.license_key, '') ILIKE $${idx}
    )`);
  }

  if (licenseType) {
    params.push(licenseType);
    conditions.push(`sl.license_type = $${params.length}`);
  }

  if (status) {
    params.push(status);
    conditions.push(`sl.status = $${params.length}`);
  }

  if (categoryId) {
    params.push(categoryId);
    conditions.push(`sl.category_id = $${params.length}`);
  }

  const whereSql =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query<SoftwareLicenseRecord>(
    `SELECT
       sl.*,
       c.name AS category_name,
       (sl.total_seats - sl.assigned_seats)::int AS available_seats,
       CASE
         WHEN sl.expiry_date IS NULL THEN NULL
         ELSE (sl.expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int
       END AS days_until_expiry,
       COALESCE(agg.active_user_ids, ARRAY[]::uuid[]) AS active_user_ids,
       COALESCE(agg.active_hardware_ids, ARRAY[]::uuid[]) AS active_hardware_ids,
       COALESCE(agg.used_keys, ARRAY[]::text[]) AS used_keys
     FROM software_licenses sl
     JOIN categories c ON c.id = sl.category_id
     LEFT JOIN LATERAL (
       SELECT
         COALESCE(array_agg(DISTINCT la.user_id) FILTER (WHERE la.user_id IS NOT NULL), ARRAY[]::uuid[]) AS active_user_ids,
         COALESCE(array_agg(DISTINCT la.hardware_id) FILTER (WHERE la.hardware_id IS NOT NULL), ARRAY[]::uuid[]) AS active_hardware_ids,
         COALESCE(array_agg(DISTINCT la.assigned_seat_key) FILTER (WHERE la.assigned_seat_key IS NOT NULL), ARRAY[]::text[]) AS used_keys
       FROM license_assignments la
       WHERE la.license_id = sl.id AND la.is_active = TRUE
     ) agg ON TRUE
     ${whereSql}
     ORDER BY sl.status ASC, sl.expiry_date ASC NULLS LAST, sl.license_name ASC`,
    params
  );

  return NextResponse.json({
    licenses: res.rows.map((row) => enrichLicenseWithKeys(row)),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createLicenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid license data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const normalizedLicenseKey =
      d.key_mode === "INDIVIDUAL_KEYS"
        ? formatLicenseKeys(parseLicenseKeys(d.license_key))
        : d.license_key || null;

    const res = await query<SoftwareLicenseRecord>(
      `INSERT INTO software_licenses (
         license_name, category_id, vendor, license_type, expiry_mode, key_mode,
         license_key, total_seats, assigned_seats, validity_days, purchase_cost,
         start_date, expiry_date, status, notes
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, 0, $9, $10,
         $11, $12, $13, $14
       ) RETURNING *, (total_seats - assigned_seats)::int AS available_seats`,
      [
        d.license_name,
        d.category_id,
        d.vendor,
        d.license_type,
        d.expiry_mode,
        d.key_mode,
        normalizedLicenseKey,
        d.total_seats,
        d.validity_days ?? null,
        d.purchase_cost,
        d.start_date || null,
        d.expiry_date || null,
        d.status,
        d.notes || null,
      ]
    );

    return NextResponse.json(
      { license: enrichLicenseWithKeys(res.rows[0]) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create license error:", err);
    return NextResponse.json(
      { error: "Failed to create software license" },
      { status: 500 }
    );
  }
}
