import { NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import { parseLicenseKeys } from "@/lib/license-keys";
import type {
  HardwareAssetRecord,
  LicenseAssignmentRecord,
  SoftwareLicenseRecord,
  UserRecord,
} from "@/types/itam";

const batchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ASSIGN_HARDWARE"),
    hardware_ids: z
      .array(z.string().uuid())
      .min(1, "Please select at least 1 hardware asset"),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
  z.object({
    action: z.literal("RETURN_HARDWARE"),
    hardware_ids: z
      .array(z.string().uuid())
      .min(1, "Please select at least 1 hardware asset to return"),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
  z.object({
    action: z.literal("CHECKOUT_LICENSES"),
    items: z
      .array(
        z.object({
          license_id: z.string().uuid(),
          hardware_id: z.string().uuid().optional().nullable(),
          assigned_seat_key: z.string().trim().max(500).optional().nullable(),
        })
      )
      .min(1, "Please select at least 1 software license"),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
  z.object({
    action: z.literal("CHECKIN_LICENSES"),
    assignment_ids: z
      .array(z.string().uuid())
      .min(1, "Please select at least 1 license assignment to check in"),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
]);

class BatchRuleError extends Error {
  constructor(
    message: string,
    public statusCode = 400
  ) {
    super(message);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id: userId } = await context.params;
  if (!isValidUuid(userId)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = batchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    const result = await withTransaction(async (client) => {
      const userRes = await client.query<UserRecord>(
        `SELECT id, employee_code, full_name, email, is_active
         FROM users WHERE id = $1`,
        [userId]
      );
      if (userRes.rows.length === 0) {
        throw new BatchRuleError("User not found", 404);
      }
      const targetUser = userRes.rows[0];

      if (payload.action === "ASSIGN_HARDWARE") {
        if (!targetUser.is_active) {
          throw new BatchRuleError(
            "Cannot assign hardware to a deactivated account"
          );
        }

        const uniqueHwIds = Array.from(new Set(payload.hardware_ids)).sort();
        const hwRes = await client.query<HardwareAssetRecord>(
          `SELECT * FROM hardware_assets
           WHERE id = ANY($1::uuid[])
           ORDER BY id ASC
           FOR UPDATE`,
          [uniqueHwIds]
        );

        if (hwRes.rows.length !== uniqueHwIds.length) {
          throw new BatchRuleError("One or more selected hardware assets were not found", 404);
        }

        for (const hw of hwRes.rows) {
          if (hw.is_deleted || hw.lifecycle_status === "RETIRED") {
            throw new BatchRuleError(
              `Asset ${hw.asset_tag} is retired and cannot be assigned`
            );
          }
          if (hw.assigned_to_user_id) {
            throw new BatchRuleError(
              `Asset ${hw.asset_tag} is already assigned to another user`
            );
          }
        }

        await client.query(
          `UPDATE hardware_assets
           SET lifecycle_status = 'IN_USE',
               assigned_to_user_id = $2,
               updated_at = NOW()
           WHERE id = ANY($1::uuid[])`,
          [uniqueHwIds, userId]
        );

        const noteText =
          payload.notes?.trim() ||
          `Assigned hardware to ${targetUser.full_name} (${targetUser.employee_code})`;

        for (const hw of hwRes.rows) {
          await client.query(
            `INSERT INTO hardware_logs (
               hardware_id, action_type, previous_status, new_status,
               holder_user_id, actor_user_id, notes
             ) VALUES ($1, 'ASSIGNED', $2, 'IN_USE', $3, $4, $5)`,
            [hw.id, hw.lifecycle_status, userId, auth.user.id, noteText]
          );
        }

        return { updatedCount: hwRes.rows.length };
      }

      if (payload.action === "RETURN_HARDWARE") {
        const uniqueHwIds = Array.from(new Set(payload.hardware_ids)).sort();
        const hwRes = await client.query<HardwareAssetRecord>(
          `SELECT * FROM hardware_assets
           WHERE id = ANY($1::uuid[]) AND assigned_to_user_id = $2
           ORDER BY id ASC
           FOR UPDATE`,
          [uniqueHwIds, userId]
        );

        if (hwRes.rows.length !== uniqueHwIds.length) {
          throw new BatchRuleError(
            "One or more selected hardware assets are not currently held by this user"
          );
        }

        await client.query(
          `UPDATE hardware_assets
           SET lifecycle_status = 'IN_STOCK',
               assigned_to_user_id = NULL,
               updated_at = NOW()
           WHERE id = ANY($1::uuid[])`,
          [uniqueHwIds]
        );

        const noteText =
          payload.notes?.trim() || `Returned hardware from ${targetUser.full_name}`;

        for (const hw of hwRes.rows) {
          await client.query(
            `INSERT INTO hardware_logs (
               hardware_id, action_type, previous_status, new_status,
               holder_user_id, actor_user_id, notes
             ) VALUES ($1, 'RETURNED', $2, 'IN_STOCK', NULL, $3, $4)`,
            [hw.id, hw.lifecycle_status, auth.user.id, noteText]
          );
        }

        return { updatedCount: hwRes.rows.length };
      }

      if (payload.action === "CHECKOUT_LICENSES") {
        if (!targetUser.is_active) {
          throw new BatchRuleError(
            "Cannot check out licenses to a deactivated account"
          );
        }

        const sortedItems = [...payload.items].sort((a, b) =>
          a.license_id.localeCompare(b.license_id)
        );
        const createdAssignments: LicenseAssignmentRecord[] = [];

        for (const item of sortedItems) {
          const licRes = await client.query<SoftwareLicenseRecord>(
            `SELECT * FROM software_licenses WHERE id = $1 FOR UPDATE`,
            [item.license_id]
          );
          if (licRes.rows.length === 0) {
            throw new BatchRuleError("Selected software license not found", 404);
          }
          const license = licRes.rows[0];

          if (license.status !== "ACTIVE") {
            throw new BatchRuleError(
              `Cannot check out "${license.license_name}" because its status is ${license.status}`
            );
          }

          if (license.assigned_seats >= license.total_seats) {
            throw new BatchRuleError(
              `Seat quota for "${license.license_name}" is full (Under-licensing Prevention)`
            );
          }

          if (license.license_type === "OEM" && !item.hardware_id) {
            throw new BatchRuleError(
              `OEM license ("${license.license_name}") requires a hardware asset for permanent binding`
            );
          }

          const seatKey =
            item.assigned_seat_key?.trim() ||
            (license.key_mode === "VOLUME_KEY" ? license.license_key : null);

          if (item.hardware_id) {
            const dupHw = await client.query<{ id: string }>(
              `SELECT id FROM license_assignments
               WHERE license_id = $1 AND hardware_id = $2 AND is_active = TRUE
               LIMIT 1`,
              [item.license_id, item.hardware_id]
            );
            if (dupHw.rows.length > 0) {
              throw new BatchRuleError(
                `This hardware asset is already bound to "${license.license_name}"`
              );
            }
          }

          if (license.license_type !== "OEM") {
            const dupUser = await client.query<{ id: string }>(
              `SELECT id FROM license_assignments
               WHERE license_id = $1 AND user_id = $2 AND is_active = TRUE
               LIMIT 1`,
              [item.license_id, userId]
            );
            if (dupUser.rows.length > 0) {
              throw new BatchRuleError(
                `This user already holds "${license.license_name}"`
              );
            }
          }

          if (license.key_mode === "INDIVIDUAL_KEYS") {
            if (!seatKey) {
              throw new BatchRuleError(
                `Please select or enter a License Key for "${license.license_name}"`
              );
            }
            const pool = parseLicenseKeys(license.license_key);
            if (pool.length > 0 && !pool.includes(seatKey)) {
              throw new BatchRuleError(
                `Selected key is not in the key pool for "${license.license_name}"`
              );
            }
            const dupKey = await client.query<{ id: string }>(
              `SELECT id FROM license_assignments
               WHERE license_id = $1 AND assigned_seat_key = $2 AND is_active = TRUE
               LIMIT 1`,
              [item.license_id, seatKey]
            );
            if (dupKey.rows.length > 0) {
              throw new BatchRuleError(
                `Key "${seatKey}" is already in use. Please choose another key.`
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
             ) RETURNING *`,
            [
              item.license_id,
              userId,
              item.hardware_id || null,
              seatKey,
              license.expiry_mode,
              license.validity_days,
              payload.notes?.trim() || null,
            ]
          );

          await client.query(
            `UPDATE software_licenses
             SET assigned_seats = assigned_seats + 1,
                 updated_at = NOW()
             WHERE id = $1`,
            [item.license_id]
          );

          createdAssignments.push(ins.rows[0]);
        }

        return {
          updatedCount: createdAssignments.length,
          assignments: createdAssignments,
        };
      }

      // CHECKIN_LICENSES
      const uniqueAssignIds = Array.from(new Set(payload.assignment_ids)).sort();
      const assignRes = await client.query<LicenseAssignmentRecord>(
        `SELECT * FROM license_assignments
         WHERE id = ANY($1::uuid[]) AND user_id = $2 AND is_active = TRUE
         ORDER BY license_id ASC, id ASC
         FOR UPDATE`,
        [uniqueAssignIds, userId]
      );

      if (assignRes.rows.length !== uniqueAssignIds.length) {
        throw new BatchRuleError(
          "One or more active license assignments were not found (may have already been checked in)"
        );
      }

      const uniqueLicenseIds = Array.from(
        new Set(assignRes.rows.map((a) => a.license_id))
      ).sort();

      const licRes = await client.query<SoftwareLicenseRecord>(
        `SELECT * FROM software_licenses
         WHERE id = ANY($1::uuid[])
         ORDER BY id ASC
         FOR UPDATE`,
        [uniqueLicenseIds]
      );

      const licenseMap = new Map(licRes.rows.map((l) => [l.id, l]));
      for (const lic of licRes.rows) {
        if (lic.license_type === "OEM") {
          throw new BatchRuleError(
            `OEM license "${lic.license_name}" is permanently bound to hardware and cannot be checked in`
          );
        }
      }

      await client.query(
        `UPDATE license_assignments
         SET is_active = FALSE,
             returned_at = NOW(),
             notes = CASE
               WHEN $2::text IS NOT NULL AND $2::text <> ''
               THEN COALESCE(notes || ' | Checked in: ', 'Checked in: ') || $2::text
               ELSE notes
             END
         WHERE id = ANY($1::uuid[]) AND is_active = TRUE`,
        [uniqueAssignIds, payload.notes?.trim() || null]
      );

      const countByLicense = new Map<string, number>();
      for (const a of assignRes.rows) {
        countByLicense.set(
          a.license_id,
          (countByLicense.get(a.license_id) ?? 0) + 1
        );
      }

      const updatedLicenses: SoftwareLicenseRecord[] = [];
      for (const [licId, count] of countByLicense.entries()) {
        const updLic = await client.query<SoftwareLicenseRecord>(
          `UPDATE software_licenses
           SET assigned_seats = GREATEST(assigned_seats - $2, 0),
               updated_at = NOW()
           WHERE id = $1
           RETURNING *, (total_seats - assigned_seats)::int AS available_seats`,
          [licId, count]
        );
        if (updLic.rows[0]) {
          updatedLicenses.push(updLic.rows[0]);
        } else {
          const prev = licenseMap.get(licId);
          if (prev) updatedLicenses.push(prev);
        }
      }

      return {
        updatedCount: assignRes.rows.length,
        licenses: updatedLicenses,
      };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof BatchRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error("Batch user assets error:", err);
    return NextResponse.json(
      { error: "Batch operation failed" },
      { status: 500 }
    );
  }
}
