import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import {
  enrichLicenseWithKeys,
  formatLicenseKeys,
  parseLicenseKeys,
} from "@/lib/license-keys";
import type { LicenseAssignmentRecord, SoftwareLicenseRecord } from "@/types/itam";

const updateLicenseSchema = z.object({
  license_name: z.string().trim().min(2).max(150).optional(),
  category_id: z.string().uuid().optional(),
  vendor: z.string().trim().min(1).max(100).optional(),
  license_type: z
    .enum(["SUBSCRIPTION", "PERPETUAL", "OEM", "OPEN_SOURCE"])
    .optional(),
  expiry_mode: z.enum(["CONTRACT_DATE", "FIRST_ACTIVATION"]).optional(),
  key_mode: z
    .enum(["IDENTITY_BASED", "VOLUME_KEY", "INDIVIDUAL_KEYS"])
    .optional(),
  license_key: z.string().max(20000).optional().nullable(),
  total_seats: z.coerce.number().int().min(0).optional(),
  validity_days: z.coerce.number().int().min(1).optional().nullable(),
  purchase_cost: z.coerce.number().min(0).optional(),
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
  status: z.enum(["ACTIVE", "EXPIRED", "REVOKED"]).optional(),
  notes: z.string().max(2000).optional().nullable(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid license ID" }, { status: 400 });
  }

  const licRes = await query<SoftwareLicenseRecord>(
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
     WHERE sl.id = $1`,
    [id]
  );

  if (licRes.rows.length === 0) {
    return NextResponse.json({ error: "License not found" }, { status: 404 });
  }

  const assignRes = await query<LicenseAssignmentRecord>(
    `SELECT
       la.*,
       u.full_name AS user_name,
       u.email AS user_email,
       u.department AS user_department,
       ha.asset_tag AS hardware_asset_tag,
       ha.name AS hardware_name
     FROM license_assignments la
     LEFT JOIN users u ON u.id = la.user_id
     LEFT JOIN hardware_assets ha ON ha.id = la.hardware_id
     WHERE la.license_id = $1
     ORDER BY la.is_active DESC, la.assigned_at DESC`,
    [id]
  );

  return NextResponse.json({
    license: enrichLicenseWithKeys(licRes.rows[0]),
    assignments: assignRes.rows,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid license ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateLicenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const current = await query<{
      assigned_seats: number;
      key_mode: SoftwareLicenseRecord["key_mode"];
    }>(`SELECT assigned_seats, key_mode FROM software_licenses WHERE id = $1`, [
      id,
    ]);
    if (current.rows.length === 0) {
      return NextResponse.json({ error: "License not found" }, { status: 404 });
    }

    if (
      d.total_seats !== undefined &&
      d.total_seats < current.rows[0].assigned_seats
    ) {
      return NextResponse.json(
        {
          error: `Cannot reduce total seats below currently assigned seats (${current.rows[0].assigned_seats} seats)`,
        },
        { status: 400 }
      );
    }

    if (d.status === "REVOKED" && current.rows[0].assigned_seats > 0) {
      return NextResponse.json(
        {
          error: `Cannot revoke this license while ${current.rows[0].assigned_seats} seat(s) are still assigned. Please check in all seats first.`,
        },
        { status: 409 }
      );
    }

    const effectiveKeyMode = d.key_mode ?? current.rows[0].key_mode;
    const normalizedLicenseKey =
      d.license_key !== undefined
        ? effectiveKeyMode === "INDIVIDUAL_KEYS"
          ? formatLicenseKeys(parseLicenseKeys(d.license_key))
          : d.license_key || null
        : null;

    const res = await query<SoftwareLicenseRecord>(
      `UPDATE software_licenses SET
         license_name = COALESCE($2, license_name),
         category_id = COALESCE($3, category_id),
         vendor = COALESCE($4, vendor),
         license_type = COALESCE($5, license_type),
         expiry_mode = COALESCE($6, expiry_mode),
         key_mode = COALESCE($7, key_mode),
         license_key = CASE WHEN $8::boolean THEN $9 ELSE license_key END,
         total_seats = COALESCE($10, total_seats),
         validity_days = CASE WHEN $11::boolean THEN $12 ELSE validity_days END,
         purchase_cost = COALESCE($13, purchase_cost),
         start_date = CASE WHEN $14::boolean THEN $15::date ELSE start_date END,
         expiry_date = CASE WHEN $16::boolean THEN $17::date ELSE expiry_date END,
         status = COALESCE($18, status),
         notes = CASE WHEN $19::boolean THEN $20 ELSE notes END,
         updated_at = NOW()
       WHERE id = $1
       RETURNING *, (total_seats - assigned_seats)::int AS available_seats`,
      [
        id,
        d.license_name ?? null,
        d.category_id ?? null,
        d.vendor ?? null,
        d.license_type ?? null,
        d.expiry_mode ?? null,
        d.key_mode ?? null,
        d.license_key !== undefined,
        normalizedLicenseKey,
        d.total_seats ?? null,
        d.validity_days !== undefined,
        d.validity_days ?? null,
        d.purchase_cost ?? null,
        d.start_date !== undefined,
        d.start_date || null,
        d.expiry_date !== undefined,
        d.expiry_date || null,
        d.status ?? null,
        d.notes !== undefined,
        d.notes ?? null,
      ]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "License not found" }, { status: 404 });
    }
    return NextResponse.json({ license: enrichLicenseWithKeys(res.rows[0]) });
  } catch (err) {
    console.error("Update license error:", err);
    return NextResponse.json(
      { error: "Failed to update license" },
      { status: 500 }
    );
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
    return NextResponse.json({ error: "Invalid license ID" }, { status: 400 });
  }

  const activeRes = await query<{ active_seats: number }>(
    `SELECT COUNT(*)::int AS active_seats
     FROM license_assignments
     WHERE license_id = $1 AND is_active = TRUE`,
    [id]
  );
  const activeSeats = activeRes.rows[0]?.active_seats ?? 0;
  if (activeSeats > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete this license while ${activeSeats} seat(s) are still assigned. Please check in all seats first.`,
      },
      { status: 409 }
    );
  }

  const res = await query<SoftwareLicenseRecord>(
    `UPDATE software_licenses
     SET is_deleted = TRUE, deleted_at = NOW(), status = 'REVOKED', updated_at = NOW()
     WHERE id = $1 AND is_deleted = FALSE
     RETURNING *`,
    [id]
  );
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "License not found" }, { status: 404 });
  }
  return NextResponse.json({ license: res.rows[0] });
}
