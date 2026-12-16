import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { verifyPassword } from "@/lib/auth";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/jwt";
import type { SessionUser, UserRole } from "@/types/itam";

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

interface DbUserRow {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  password_hash: string;
  department: string;
  position: string | null;
  role: UserRole;
  is_active: boolean;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login credentials" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const res = await query<DbUserRow>(
      `SELECT id, employee_code, full_name, email, password_hash, department, position, role, is_active
       FROM users
       WHERE LOWER(email) = $1 AND is_deleted = FALSE
       LIMIT 1`,
      [email]
    );

    const dbUser = res.rows[0];
    if (!dbUser) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (!dbUser.is_active) {
      return NextResponse.json(
        { error: "This account has been deactivated. Please contact IT Admin." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, dbUser.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const sessionUser: SessionUser = {
      id: dbUser.id,
      employee_code: dbUser.employee_code,
      full_name: dbUser.full_name,
      email: dbUser.email,
      department: dbUser.department,
      position: dbUser.position,
      role: dbUser.role,
    };

    const token = await signSessionToken(sessionUser);
    const response = NextResponse.json({ user: sessionUser });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to connect to the database. Please check PostgreSQL." },
      { status: 500 }
    );
  }
}
