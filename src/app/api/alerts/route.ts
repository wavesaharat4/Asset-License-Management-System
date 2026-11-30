import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import type { AlertLogRecord } from "@/types/itam";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const res = await query<AlertLogRecord>(
    `SELECT * FROM alert_logs ORDER BY sent_at DESC LIMIT 200`
  );

  return NextResponse.json({ logs: res.rows });
}
