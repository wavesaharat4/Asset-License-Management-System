import { SignJWT, jwtVerify } from "jose";
import type { SessionUser, UserRole } from "@/types/itam";

export const SESSION_COOKIE_NAME = "bmsp_itam_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "bmsp-itam-dev-fallback-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    employee_code: user.employee_code,
    full_name: user.full_name,
    email: user.email,
    department: user.department,
    position: user.position,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.email !== "string") {
      return null;
    }
    const role: UserRole = payload.role === "ADMIN" ? "ADMIN" : "USER";
    return {
      id: payload.sub,
      employee_code: String(payload.employee_code ?? ""),
      full_name: String(payload.full_name ?? ""),
      email: payload.email,
      department: String(payload.department ?? ""),
      position: payload.position ? String(payload.position) : null,
      role,
    };
  } catch {
    return null;
  }
}
