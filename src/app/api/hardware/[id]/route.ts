import { NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import type {
  HardwareActionType,
  HardwareAssetRecord,
  HardwareLogRecord,
  LicenseAssignmentRecord,
} from "@/types/itam";

const updateHardwareSchema = z.object({
  asset_tag: z.string().trim().min(2).max(50).optional(),
  name: z.string().trim().min(2).max(150).optional(),
  category_id: z.string().uuid().optional(),
  serial_number: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .or(z.literal("")),
  specifications: z.record(z.string(), z.string()).optional(),
  lifecycle_status: z
    .enum(["IN_STOCK", "IN_USE", "MAINTENANCE", "RETIRED"])
    .optional(),
  location: z.string().trim().min(1).max(150).optional(),
  assigned_to_user_id: z.string().uuid().optional().nullable(),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  purchase_cost: z.coerce.number().min(0).optional(),
  useful_life_years: z.coerce.number().int().min(1).max(50).optional(),
  salvage_value: z.coerce.number().min(0).optional(),
  warranty_expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  image_url: z.string().trim().max(500).optional().nullable().or(z.literal("")),
  notes: z.string().max(2000).optional().nullable(),
  change_note: z.string().max(500).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid asset UUID" }, { status: 400 });
  }

  const assetRes = await query<HardwareAssetRecord>(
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
     WHERE h.id = $1`,
    [id]
  );

  if (assetRes.rows.length === 0) {
    return NextResponse.json({ error: "Hardware asset not found" }, { status: 404 });
  }

  const [logsRes, licensesRes] = await Promise.all([
    query<HardwareLogRecord>(
      `SELECT
         l.*,
         hu.full_name AS holder_name,
         au.full_name AS actor_name
       FROM hardware_logs l
       LEFT JOIN users hu ON hu.id = l.holder_user_id
       JOIN users au ON au.id = l.actor_user_id
       WHERE l.hardware_id = $1
       ORDER BY l.created_at DESC`,
      [id]
    ),
    query<LicenseAssignmentRecord>(
      `SELECT
         la.*,
         sl.license_name,
         sl.vendor,
         sl.license_type,
         u.full_name AS user_name
       FROM license_assignments la
       JOIN software_licenses sl ON sl.id = la.license_id
       LEFT JOIN users u ON u.id = la.user_id
       WHERE la.hardware_id = $1 AND la.is_active = TRUE
       ORDER BY la.assigned_at DESC`,
      [id]
    ),
  ]);

  const asset = assetRes.rows[0];
  const isAdmin = auth.user.role === "ADMIN";
  const isOwner = asset.assigned_to_user_id === auth.user.id;

  const visibleBoundLicenses =
    isAdmin || isOwner
      ? licensesRes.rows
      : licensesRes.rows.map((lic) => ({ ...lic, assigned_seat_key: null }));

  return NextResponse.json({
    asset,
    logs: logsRes.rows,
    boundLicenses: visibleBoundLicenses,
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
    return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateHardwareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const existingRes = await client.query<HardwareAssetRecord>(
        `SELECT * FROM hardware_assets WHERE id = $1 FOR UPDATE`,
        [id]
      );
      if (existingRes.rows.length === 0) {
        return null;
      }
      const prev = existingRes.rows[0];

      let nextStatus = d.lifecycle_status ?? prev.lifecycle_status;
      let nextHolder =
        d.assigned_to_user_id !== undefined
          ? d.assigned_to_user_id || null
          : prev.assigned_to_user_id;

      if (d.lifecycle_status === "IN_STOCK" || d.lifecycle_status === "RETIRED") {
        if (d.lifecycle_status === "RETIRED" || d.assigned_to_user_id === undefined) {
          nextHolder = null;
        } else if (nextHolder) {
          nextStatus = "IN_USE";
        }
      } else if (nextHolder && nextStatus === "IN_STOCK") {
        nextStatus = "IN_USE";
      } else if (
        !nextHolder &&
        nextStatus === "IN_USE" &&
        d.assigned_to_user_id !== undefined
      ) {
        nextStatus = "IN_STOCK";
      }
      const warrantyDate =
        d.warranty_expiry_date !== undefined
          ? d.warranty_expiry_date || null
          : prev.warranty_expiry_date;

      const upd = await client.query<HardwareAssetRecord>(
        `UPDATE hardware_assets SET
           asset_tag = COALESCE($2, asset_tag),
           name = COALESCE($3, name),
           category_id = COALESCE($4, category_id),
           serial_number = CASE WHEN $5::boolean THEN $6 ELSE serial_number END,
           specifications = COALESCE($7::jsonb, specifications),
           lifecycle_status = $8,
           location = COALESCE($9, location),
           assigned_to_user_id = $10,
           purchase_date = COALESCE($11, purchase_date),
           purchase_cost = COALESCE($12, purchase_cost),
           useful_life_years = COALESCE($13, useful_life_years),
           salvage_value = COALESCE($14, salvage_value),
           warranty_expiry_date = $15,
           image_url = CASE WHEN $16::boolean THEN $17 ELSE image_url END,
           notes = CASE WHEN $18::boolean THEN $19 ELSE notes END,
           updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [
          id,
          d.asset_tag ?? null,
          d.name ?? null,
          d.category_id ?? null,
          d.serial_number !== undefined,
          d.serial_number?.trim() || null,
          d.specifications ? JSON.stringify(d.specifications) : null,
          nextStatus,
          d.location ?? null,
          nextHolder,
          d.purchase_date ?? null,
          d.purchase_cost ?? null,
          d.useful_life_years ?? null,
          d.salvage_value ?? null,
          warrantyDate,
          d.image_url !== undefined,
          d.image_url?.trim() || null,
          d.notes !== undefined,
          d.notes ?? null,
        ]
      );

      let actionType: HardwareActionType = "STATUS_CHANGE";
      if (nextStatus === "RETIRED" && prev.lifecycle_status !== "RETIRED") {
        actionType = "RETIRED";
      } else if (nextHolder && nextHolder !== prev.assigned_to_user_id) {
        actionType = "ASSIGNED";
      } else if (!nextHolder && prev.assigned_to_user_id) {
        actionType = "RETURNED";
      }

      await client.query(
        `INSERT INTO hardware_logs (
           hardware_id, action_type, previous_status, new_status,
           holder_user_id, actor_user_id, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          actionType,
          prev.lifecycle_status,
          nextStatus,
          nextHolder,
          auth.user.id,
          d.change_note || "Updated hardware details",
        ]
      );

      return upd.rows[0];
    });

    if (!updated) {
      return NextResponse.json({ error: "Hardware asset not found" }, { status: 404 });
    }
    return NextResponse.json({ asset: updated });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "Asset Tag or Serial Number conflicts with another record" },
        { status: 409 }
      );
    }
    console.error("Update hardware error:", err);
    return NextResponse.json({ error: "Failed to update hardware asset" }, { status: 500 });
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
    return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
  }

  try {
    const result = await withTransaction(async (client) => {
      const prevRes = await client.query<HardwareAssetRecord>(
        `SELECT * FROM hardware_assets WHERE id = $1 AND is_deleted = FALSE FOR UPDATE`,
        [id]
      );
      if (prevRes.rows.length === 0) return { status: 404 as const };
      const prev = prevRes.rows[0];

      if (prev.assigned_to_user_id) {
        return {
          status: 409 as const,
          error:
            "Cannot delete this asset while it is assigned to a user. Please return it to stock first.",
        };
      }

      const licRes = await client.query<{ bound_licenses: number }>(
        `SELECT COUNT(*)::int AS bound_licenses
         FROM license_assignments
         WHERE hardware_id = $1 AND is_active = TRUE`,
        [id]
      );
      const boundLicenses = licRes.rows[0]?.bound_licenses ?? 0;
      if (boundLicenses > 0) {
        return {
          status: 409 as const,
          error: `Cannot delete this asset while ${boundLicenses} active software license(s) are bound to it. Please check in the license(s) first.`,
        };
      }

      const upd = await client.query<HardwareAssetRecord>(
        `UPDATE hardware_assets
         SET is_deleted = TRUE,
             deleted_at = NOW(),
             lifecycle_status = 'RETIRED',
             assigned_to_user_id = NULL,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id]
      );

      await client.query(
        `INSERT INTO hardware_logs (
           hardware_id, action_type, previous_status, new_status,
           holder_user_id, actor_user_id, notes
         ) VALUES ($1, 'SOFT_DELETED', $2, 'RETIRED', NULL, $3, $4)`,
        [
          id,
          prev.lifecycle_status,
          auth.user.id,
          `Soft Delete: Retired and archived (${prev.asset_tag})`,
        ]
      );

      return { status: 200 as const, asset: upd.rows[0] };
    });

    if (result.status === 404) {
      return NextResponse.json({ error: "Hardware asset not found" }, { status: 404 });
    }
    if (result.status === 409) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }
    return NextResponse.json({ asset: result.asset });
  } catch (err) {
    console.error("Soft delete hardware error:", err);
    return NextResponse.json({ error: "Failed to delete asset" }, { status: 500 });
  }
}
