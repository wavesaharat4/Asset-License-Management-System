import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  ALERT_RECIPIENT_SETTING_KEY,
  getAlertRecipientConfig,
  parseEmailList,
} from "@/lib/settings";

const updateSettingsSchema = z.object({
  alertRecipientEmail: z.string().max(1000),
});

const singleEmailSchema = z.string().email();

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const config = await getAlertRecipientConfig();
  return NextResponse.json(config);
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const emails = parseEmailList(parsed.data.alertRecipientEmail);
    if (emails.length === 0) {
      return NextResponse.json(
        { error: "Please provide at least one recipient email" },
        { status: 400 }
      );
    }

    for (const email of emails) {
      if (!singleEmailSchema.safeParse(email).success) {
        return NextResponse.json(
          { error: `Invalid email format: ${email}` },
          { status: 400 }
        );
      }
    }

    const normalized = emails.join(", ");
    await query(
      `INSERT INTO system_settings (key, value, updated_by, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (key) DO UPDATE SET
         value = EXCLUDED.value,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      [ALERT_RECIPIENT_SETTING_KEY, normalized, auth.user.id]
    );

    const config = await getAlertRecipientConfig();
    return NextResponse.json(config);
  } catch (err) {
    console.error("Update alert settings error:", err);
    return NextResponse.json(
      { error: "Failed to save alert email settings" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    await query(`DELETE FROM system_settings WHERE key = $1`, [
      ALERT_RECIPIENT_SETTING_KEY,
    ]);
    const config = await getAlertRecipientConfig();
    return NextResponse.json(config);
  } catch (err) {
    console.error("Clear alert settings error:", err);
    return NextResponse.json(
      { error: "Failed to clear alert email settings" },
      { status: 500 }
    );
  }
}
