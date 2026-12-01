import { NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import { parseLicenseKeys } from "@/lib/license-keys";
import type { LicenseAssignmentRecord, SoftwareLicenseRecord } from "@/types/itam";

const checkoutSchema = z.object({
  user_id: z.string().uuid().optional().nullable(),
  hardware_id: z.string().uuid().optional().nullable(),
  assigned_seat_key: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

class CheckoutRuleError extends Error {
  constructor(message: string, public statusCode = 400) {
    super(message);
  }
}

export async function POST(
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
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลการเบิกสิทธิ์ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (!d.user_id && !d.hardware_id) {
      return NextResponse.json(
        { error: "กรุณาระบุผู้ใช้งานหรืออุปกรณ์ฮาร์ดแวร์อย่างน้อย 1 รายการ" },
        { status: 400 }
      );
    }

    const result = await withTransaction(async (client) => {
      const licRes = await client.query<SoftwareLicenseRecord>(
        `SELECT * FROM software_licenses WHERE id = $1 FOR UPDATE`,
        [id]
      );
      if (licRes.rows.length === 0) {
        throw new CheckoutRuleError("ไม่พบข้อมูลซอฟต์แวร์ไลเซนส์", 404);
      }
      const license = licRes.rows[0];

      if (license.status !== "ACTIVE") {
        throw new CheckoutRuleError(
          `ไม่สามารถเบิกสิทธิ์ได้ เนื่องจากสถานะไลเซนส์คือ ${license.status}`,
          400
        );
      }

      if (license.assigned_seats >= license.total_seats) {
        throw new CheckoutRuleError(
          "โควตาสิทธิ์เต็มแล้ว ไม่สามารถเบิกเกินสิทธิ์ได้ (Under-licensing Prevention)",
          400
        );
      }

      if (license.license_type === "OEM" && !d.hardware_id) {
        throw new CheckoutRuleError(
          "ไลเซนส์ประเภท OEM จำเป็นต้องระบุอุปกรณ์ฮาร์ดแวร์ (hardware_id) เพื่อผูกติดเครื่อง",
          400
        );
      }

      const seatKey =
        d.assigned_seat_key?.trim() ||
        (license.key_mode === "VOLUME_KEY" ? license.license_key : null);

      if (d.hardware_id) {
        const dupHw = await client.query<{ id: string }>(
          `SELECT id FROM license_assignments
           WHERE license_id = $1 AND hardware_id = $2 AND is_active = TRUE
           LIMIT 1`,
          [id, d.hardware_id]
        );
        if (dupHw.rows.length > 0) {
          throw new CheckoutRuleError(
            `อุปกรณ์นี้ผูกกับไลเซนส์ "${license.license_name}" อยู่แล้ว ไม่สามารถผูกซ้ำได้`,
            400
          );
        }
      }

      if (d.user_id && license.license_type !== "OEM") {
        const dupUser = await client.query<{ id: string }>(
          `SELECT id FROM license_assignments
           WHERE license_id = $1 AND user_id = $2 AND is_active = TRUE
           LIMIT 1`,
          [id, d.user_id]
        );
        if (dupUser.rows.length > 0) {
          throw new CheckoutRuleError(
            `ผู้ใช้งานนี้ถือครองไลเซนส์ "${license.license_name}" อยู่แล้ว ไม่สามารถเบิกซ้ำได้`,
            400
          );
        }
      }

      if (license.key_mode === "INDIVIDUAL_KEYS") {
        if (!seatKey) {
          throw new CheckoutRuleError(
            `กรุณาเลือกหรือระบุ License Key สำหรับ "${license.license_name}"`,
            400
          );
        }
        const pool = parseLicenseKeys(license.license_key);
        if (pool.length > 0 && !pool.includes(seatKey)) {
          throw new CheckoutRuleError(
            `คีย์ที่เลือกไม่อยู่ในรายการคีย์ของ "${license.license_name}"`,
            400
          );
        }
        const dupKey = await client.query<{ id: string }>(
          `SELECT id FROM license_assignments
           WHERE license_id = $1 AND assigned_seat_key = $2 AND is_active = TRUE
           LIMIT 1`,
          [id, seatKey]
        );
        if (dupKey.rows.length > 0) {
          throw new CheckoutRuleError(
            `คีย์ "${seatKey}" ถูกใช้งานอยู่แล้ว กรุณาเลือกคีย์อื่น`,
            400
          );
        }
      }

      const ins = await client.query<LicenseAssignmentRecord>(
        `INSERT INTO license_assignments (
           license_id, user_id, hardware_id, assigned_seat_key,
           activated_at, seat_expiry_date, is_active, notes
         ) VALUES (
           $1, $2, $3, $4,
           NOW(),
           CASE
             WHEN $5::text = 'FIRST_ACTIVATION' AND $6::int IS NOT NULL AND $6::int > 0
             THEN ((NOW() AT TIME ZONE 'Asia/Bangkok')::date + $6::int)
             ELSE NULL
           END,
           TRUE,
           $7
         )
         RETURNING *`,
        [
          id,
          d.user_id || null,
          d.hardware_id || null,
          seatKey,
          license.expiry_mode,
          license.validity_days,
          d.notes || null,
        ]
      );

      const upd = await client.query<SoftwareLicenseRecord>(
        `UPDATE software_licenses
         SET assigned_seats = assigned_seats + 1,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *, (total_seats - assigned_seats)::int AS available_seats`,
        [id]
      );

      return { assignment: ins.rows[0], license: upd.rows[0] };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof CheckoutRuleError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("License checkout error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถเบิกสิทธิ์ซอฟต์แวร์ได้" },
      { status: 500 }
    );
  }
}
