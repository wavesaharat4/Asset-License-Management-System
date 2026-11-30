import { NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isValidUuid } from "@/lib/utils";
import type { HardwareAssetRecord, HardwareLifecycleStatus } from "@/types/itam";

const logActionSchema = z.object({
  action_type: z.enum([
    "STATUS_CHANGE",
    "ASSIGNED",
    "RETURNED",
    "REPAIR_SENT",
    "REPAIR_COMPLETED",
    "RETIRED",
  ]),
  new_status: z
    .enum(["IN_STOCK", "IN_USE", "MAINTENANCE", "RETIRED"])
    .optional(),
  holder_user_id: z.string().uuid().optional().nullable(),
  repair_vendor: z.string().trim().max(150).optional().nullable(),
  repair_cost: z.coerce.number().min(0).optional().nullable(),
  notes: z.string().trim().min(1, "กรุณาระบุหมายเหตุการดำเนินการ").max(2000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "รหัสทรัพย์สินไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = logActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const result = await withTransaction(async (client) => {
      const prevRes = await client.query<HardwareAssetRecord>(
        `SELECT * FROM hardware_assets WHERE id = $1 FOR UPDATE`,
        [id]
      );
      if (prevRes.rows.length === 0) return null;
      const prev = prevRes.rows[0];

      let nextStatus: HardwareLifecycleStatus =
        d.new_status ?? prev.lifecycle_status;
      if (d.action_type === "REPAIR_SENT") {
        nextStatus = "MAINTENANCE";
      } else if (d.action_type === "REPAIR_COMPLETED" && !d.new_status) {
        nextStatus = prev.assigned_to_user_id ? "IN_USE" : "IN_STOCK";
      } else if (d.action_type === "RETIRED") {
        nextStatus = "RETIRED";
      }

      let nextHolder = prev.assigned_to_user_id;
      if (d.action_type === "RETURNED" || d.action_type === "RETIRED") {
        nextHolder = null;
      } else if (d.holder_user_id !== undefined) {
        nextHolder = d.holder_user_id;
      }

      const upd = await client.query<HardwareAssetRecord>(
        `UPDATE hardware_assets
         SET lifecycle_status = $2,
             assigned_to_user_id = $3,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id, nextStatus, nextHolder]
      );

      const logIns = await client.query(
        `INSERT INTO hardware_logs (
           hardware_id, action_type, previous_status, new_status,
           holder_user_id, actor_user_id, repair_vendor, repair_cost, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          id,
          d.action_type,
          prev.lifecycle_status,
          nextStatus,
          nextHolder,
          auth.user.id,
          d.repair_vendor || null,
          d.repair_cost ?? null,
          d.notes,
        ]
      );

      return { asset: upd.rows[0], log: logIns.rows[0] };
    });

    if (!result) {
      return NextResponse.json({ error: "ไม่พบข้อมูลฮาร์ดแวร์" }, { status: 404 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Hardware log action error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกประวัติฮาร์ดแวร์ได้" },
      { status: 500 }
    );
  }
}
