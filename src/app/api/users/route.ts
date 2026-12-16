import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";
import type { UserRecord } from "@/types/itam";

const createUserSchema = z.object({
  employee_code: z.string().trim().min(2, "Employee code is required").max(30),
  full_name: z.string().trim().min(2, "Full name is required").max(150),
  email: z.string().trim().email("Invalid email format").max(150),
  password: z.string().min(6, "Password must be at least 6 characters"),
  department: z.string().trim().min(1, "Department is required").max(100),
  position: z.string().trim().max(100).optional().nullable(),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
  is_active: z.boolean().default(true),
});

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get("activeOnly") === "true";

  const sql = `
    SELECT
      u.id,
      u.employee_code,
      u.full_name,
      u.email,
      u.department,
      u.position,
      u.role,
      u.is_active,
      u.created_at,
      u.updated_at,
      (
        SELECT COUNT(*)::int
        FROM hardware_assets h
        WHERE h.assigned_to_user_id = u.id AND h.is_deleted = FALSE
      ) AS hardware_count,
      (
        SELECT COUNT(*)::int
        FROM license_assignments la
        WHERE la.user_id = u.id AND la.is_active = TRUE
      ) AS license_count
    FROM users u
    WHERE u.is_deleted = FALSE
    ${activeOnly ? "AND u.is_active = TRUE" : ""}
    ORDER BY u.employee_code ASC
  `;

  const res = await query<UserRecord>(sql);
  return NextResponse.json({ users: res.rows });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const passwordHash = await hashPassword(d.password);

    const res = await query<UserRecord>(
      `INSERT INTO users (employee_code, full_name, email, password_hash, department, position, role, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, employee_code, full_name, email, department, position, role, is_active, created_at, updated_at`,
      [
        d.employee_code,
        d.full_name,
        d.email.toLowerCase(),
        passwordHash,
        d.department,
        d.position || null,
        d.role,
        d.is_active,
      ]
    );

    return NextResponse.json({ user: res.rows[0] }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23505") {
      return NextResponse.json(
        { error: "Employee code or email already exists" },
        { status: 409 }
      );
    }
    console.error("Create user error:", err);
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
