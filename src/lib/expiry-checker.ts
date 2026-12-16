import { query } from "@/lib/db";
import { sendExpiryAlertMail } from "@/lib/graph-mail";
import { getAlertRecipientConfig } from "@/lib/settings";
import type { AlertTargetType } from "@/types/itam";

interface CandidateRow {
  target_type: AlertTargetType;
  target_id: string;
  target_name: string;
  threshold_days: 30 | 15 | 7;
  expiry_date: string;
  details: string;
  app_path: string;
  holder_emails: string[];
}

export interface ExpiryCheckSummary {
  scannedCandidates: number;
  alertsDispatched: number;
  alertsSkippedDuplicate: number;
  alertsFailed: number;
  mockModeCount: number;
}

function deduplicateEmails(emails: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of emails) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(trimmed);
    }
  }
  return result;
}

export async function runExpiryCheck(): Promise<ExpiryCheckSummary> {
  const recipientConfig = await getAlertRecipientConfig();
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/$/, "");

  const [hwRes, licRes] = await Promise.all([
    query<{
      id: string;
      asset_tag: string;
      name: string;
      location: string;
      category_type: string;
      expiry_date: string;
      days_left: 30 | 15 | 7;
      holder_email: string | null;
      holder_name: string | null;
    }>(`
      SELECT
        h.id,
        h.asset_tag,
        h.name,
        h.location,
        c.type AS category_type,
        h.warranty_expiry_date::text AS expiry_date,
        (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int AS days_left,
        u.email AS holder_email,
        u.full_name AS holder_name
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      LEFT JOIN users u
        ON u.id = h.assigned_to_user_id AND u.is_active = TRUE AND u.is_deleted = FALSE
      WHERE h.is_deleted = FALSE
        AND h.warranty_expiry_date IS NOT NULL
        AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) IN (30, 15, 7)
    `),
    query<{
      id: string;
      license_name: string;
      vendor: string;
      assigned_seats: number;
      total_seats: number;
      expiry_date: string;
      days_left: 30 | 15 | 7;
      holder_emails: string[];
      holder_names: string[];
    }>(`
      SELECT
        sl.id,
        sl.license_name,
        sl.vendor,
        sl.assigned_seats,
        sl.total_seats,
        sl.expiry_date::text AS expiry_date,
        (sl.expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int AS days_left,
        COALESCE(ARRAY_AGG(DISTINCT u.email) FILTER (WHERE u.email IS NOT NULL), '{}') AS holder_emails,
        COALESCE(ARRAY_AGG(DISTINCT u.full_name) FILTER (WHERE u.full_name IS NOT NULL), '{}') AS holder_names
      FROM software_licenses sl
      LEFT JOIN license_assignments la
        ON la.license_id = sl.id AND la.is_active = TRUE
      LEFT JOIN users u
        ON u.id = la.user_id AND u.is_active = TRUE AND u.is_deleted = FALSE
      WHERE sl.status = 'ACTIVE'
        AND sl.is_deleted = FALSE
        AND sl.expiry_date IS NOT NULL
        AND (sl.expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) IN (30, 15, 7)
      GROUP BY sl.id
    `),
  ]);

  const candidates: CandidateRow[] = [
    ...hwRes.rows.map((h) => ({
      target_type: (h.category_type === "OFFICE_ASSET"
        ? "OFFICE_ASSET_WARRANTY"
        : "HARDWARE_WARRANTY") as AlertTargetType,
      target_id: h.id,
      target_name: `${h.asset_tag} - ${h.name}`,
      threshold_days: h.days_left,
      expiry_date: h.expiry_date,
      details: `Location: ${h.location}${h.holder_name ? ` | Holder: ${h.holder_name}` : ""}`,
      app_path: `/hardware/${h.id}`,
      holder_emails: h.holder_email ? [h.holder_email] : [],
    })),
    ...licRes.rows.map((l) => ({
      target_type: "SOFTWARE_LICENSE" as const,
      target_id: l.id,
      target_name: l.license_name,
      threshold_days: l.days_left,
      expiry_date: l.expiry_date,
      details: `Vendor: ${l.vendor} | Seats: ${l.assigned_seats}/${l.total_seats}${
        l.holder_names.length > 0
          ? ` | Assigned Users: ${l.holder_names.join(", ")}`
          : ""
      }`,
      app_path: `/licenses/${l.id}`,
      holder_emails: l.holder_emails || [],
    })),
  ];

  let alertsDispatched = 0;
  let alertsSkippedDuplicate = 0;
  let alertsFailed = 0;
  let mockModeCount = 0;

  for (const item of candidates) {
    const existing = await query<{ id: string }>(
      `SELECT id FROM alert_logs
       WHERE target_type = $1
         AND target_id = $2
         AND threshold_days = $3
         AND expiry_date = $4::date`,
      [item.target_type, item.target_id, item.threshold_days, item.expiry_date]
    );

    if (existing.rows.length > 0) {
      alertsSkippedDuplicate += 1;
      continue;
    }

    const recipientEmails = deduplicateEmails([
      ...recipientConfig.emails,
      ...item.holder_emails,
    ]);
    if (recipientEmails.length === 0) {
      alertsFailed += 1;
      continue;
    }
    const recipientSummary = recipientEmails.join(", ");

    const sendRes = await sendExpiryAlertMail({
      targetType: item.target_type,
      targetName: item.target_name,
      thresholdDays: item.threshold_days,
      expiryDate: item.expiry_date,
      recipientEmails,
      details: item.details,
      appLink: `${baseUrl}${item.app_path}`,
    });

    const insertRes = await query<{ id: string }>(
      `INSERT INTO alert_logs (
         target_type, target_id, target_name, threshold_days,
         expiry_date, recipient_email, status, is_mock, email_html, error_message
       ) VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10)
       ON CONFLICT (target_type, target_id, threshold_days, expiry_date) DO NOTHING
       RETURNING id`,
      [
        item.target_type,
        item.target_id,
        item.target_name,
        item.threshold_days,
        item.expiry_date,
        recipientSummary,
        sendRes.success ? "SENT" : "FAILED",
        sendRes.isMock,
        sendRes.emailHtml,
        sendRes.errorMessage || null,
      ]
    );

    if (insertRes.rows.length === 0) {
      alertsSkippedDuplicate += 1;
      continue;
    }

    if (sendRes.success) {
      alertsDispatched += 1;
      if (sendRes.isMock) mockModeCount += 1;
    } else {
      alertsFailed += 1;
    }
  }

  return {
    scannedCandidates: candidates.length,
    alertsDispatched,
    alertsSkippedDuplicate,
    alertsFailed,
    mockModeCount,
  };
}
