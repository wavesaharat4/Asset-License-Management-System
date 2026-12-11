import { NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import type { LicenseAssignmentRecord, SoftwareLicenseRecord } from "@/types/itam";

const checkinSchema = z.object({
  assignment_id: z.string().uuid("Invalid assignment ID"),
  notes: z.string().trim().max(1000).optional().nullable(),
});

class CheckinRuleError extends Error {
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
    const parsed = checkinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid check-in data" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const result = await withTransaction(async (client) => {
      const licRes = await client.query<SoftwareLicenseRecord>(
        `SELECT * FROM software_licenses WHERE id = $1 FOR UPDATE`,
        [id]
      );
      if (licRes.rows.length === 0) {
        throw new CheckinRuleError("Software license not found", 404);
      }
      const license = licRes.rows[0];

      if (license.license_type === "OEM") {
        throw new CheckinRuleError(
          "OEM licenses are permanently bound to hardware and cannot be checked in or reassigned",
          400
        );
      }

      const updAssign = await client.query<LicenseAssignmentRecord>(
        `UPDATE license_assignments
         SET is_active = FALSE,
             returned_at = NOW(),
             notes = CASE
               WHEN $3::text IS NOT NULL AND $3::text <> ''
               THEN COALESCE(notes || ' | Checked in: ', 'Checked in: ') || $3::text
               ELSE notes
             END
         WHERE id = $1 AND license_id = $2 AND is_active = TRUE
         RETURNING *`,
        [d.assignment_id, id, d.notes || null]
      );

      if (updAssign.rows.length === 0) {
        throw new CheckinRuleError(
          "Active license assignment not found (may have already been checked in)",
          404
        );
      }

      const updLic = await client.query<SoftwareLicenseRecord>(
        `UPDATE software_licenses
         SET assigned_seats = GREATEST(assigned_seats - 1, 0),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *, (total_seats - assigned_seats)::int AS available_seats`,
        [id]
      );

      return { assignment: updAssign.rows[0], license: updLic.rows[0] };
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof CheckinRuleError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }
    console.error("License checkin error:", err);
    return NextResponse.json(
      { error: "Failed to check in software license" },
      { status: 500 }
    );
  }
}
