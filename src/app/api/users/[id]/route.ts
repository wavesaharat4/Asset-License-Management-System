import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import type {
  HardwareAssetRecord,
  LicenseAssignmentRecord,
  UserRecord,
} from "@/types/itam";

const updateUserSchema = z.object({
  employee_code: z.string().trim().min(2).max(30).optional(),
  full_name: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().max(150).optional(),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
  department: z.string().trim().min(1).max(100).optional(),
  position: z.string().trim().max(100).optional().nullable(),
  role: z.enum(["ADMIN", "USER"]).optional(),
  is_active: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const [userRes, hwRes, licRes] = await Promise.all([
    query<UserRecord>(
      `SELECT id, employee_code, full_name, email, department, position, role, is_active, created_at, updated_at
       FROM users WHERE id = $1 AND is_deleted = FALSE`,
      [id]
    ),
    query<HardwareAssetRecord>(
      `SELECT
         h.*,
         c.name AS category_name,
         CASE
           WHEN h.warranty_expiry_date IS NULL THEN NULL
           ELSE (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int
         END AS days_until_warranty_expiry
       FROM hardware_assets h
       JOIN categories c ON c.id = h.category_id
       WHERE h.assigned_to_user_id = $1 AND h.is_deleted = FALSE
       ORDER BY h.asset_tag ASC`,
      [id]
    ),
    query<LicenseAssignmentRecord>(
      `SELECT
         la.*,
         sl.license_name,
         sl.vendor,
         sl.license_type,
         sl.key_mode AS license_key_mode,
         sl.expiry_date AS license_expiry_date,
         ha.asset_tag AS hardware_asset_tag,
         ha.name AS hardware_name
       FROM license_assignments la
       JOIN software_licenses sl ON sl.id = la.license_id
       LEFT JOIN hardware_assets ha ON ha.id = la.hardware_id
       WHERE la.user_id = $1
       ORDER BY la.is_active DESC, la.assigned_at DESC`,
      [id]
    ),
  ]);

  if (userRes.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  return NextResponse.json({
    user: userRes.rows[0],
    hardware: hwRes.rows,
    licenseAssignments: licRes.rows,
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
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const passwordHash = d.password ? await hashPassword(d.password) : null;

    const res = await query<UserRecord>(
      `UPDATE users SET
         employee_code = COALESCE($2, employee_code),
         full_name = COALESCE($3, full_name),
         email = COALESCE($4, email),
         password_hash = COALESCE($5, password_hash),
         department = COALESCE($6, department),
         position = CASE WHEN $7::boolean THEN $8 ELSE position END,
         role = COALESCE($9, role),
         is_active = COALESCE($10, is_active),
         updated_at = NOW()
       WHERE id = $1
       RETURNING id, employee_code, full_name, email, department, position, role, is_active, created_at, updated_at`,
      [
        id,
        d.employee_code ?? null,
        d.full_name ?? null,
        d.email ? d.email.toLowerCase() : null,
        passwordHash,
        d.department ?? null,
        d.position !== undefined,
        d.position ?? null,
        d.role ?? null,
        d.is_active ?? null,
      ]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user: res.rows[0] });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "Employee code or email conflicts with another user" },
        { status: 409 }
      );
    }
    console.error("Update user error:", err);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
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
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  if (id === auth.user.id) {
    return NextResponse.json(
      { error: "Cannot delete your currently signed-in account" },
      { status: 400 }
    );
  }

  const holdingsRes = await query<{ hw_count: number; lic_count: number }>(
    `SELECT
       (SELECT COUNT(*)::int FROM hardware_assets WHERE assigned_to_user_id = $1 AND is_deleted = FALSE) AS hw_count,
       (SELECT COUNT(*)::int FROM license_assignments WHERE user_id = $1 AND is_active = TRUE) AS lic_count`,
    [id]
  );
  const { hw_count, lic_count } = holdingsRes.rows[0] ?? { hw_count: 0, lic_count: 0 };
  if (hw_count > 0 || lic_count > 0) {
    return NextResponse.json(
      { error: "Cannot delete user while they still hold active assets or licenses. Please return/check-in first." },
      { status: 409 }
    );
  }

  const res = await query<UserRecord>(
    `UPDATE users
     SET is_deleted = TRUE, deleted_at = NOW(), is_active = FALSE, updated_at = NOW()
     WHERE id = $1 AND is_deleted = FALSE
     RETURNING id, employee_code, full_name, email, department, position, role, is_active, created_at, updated_at`,
    [id]
  );

  if (res.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ user: res.rows[0] });
}
