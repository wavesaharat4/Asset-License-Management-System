import { query } from "@/lib/db";

export const ALERT_RECIPIENT_SETTING_KEY = "alert_recipient_email";

export interface AlertRecipientConfig {
  alertRecipientEmail: string;
  emails: string[];
  configured: boolean;
}

export function parseEmailList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(trimmed);
    }
  }
  return result;
}

export async function getAlertRecipientConfig(): Promise<AlertRecipientConfig> {
  try {
    const res = await query<{ value: string }>(
      `SELECT value FROM system_settings WHERE key = $1 LIMIT 1`,
      [ALERT_RECIPIENT_SETTING_KEY]
    );
    const dbVal = res.rows[0]?.value?.trim();
    if (dbVal) {
      const emails = parseEmailList(dbVal);
      if (emails.length > 0) {
        return {
          alertRecipientEmail: emails.join(", "),
          emails,
          configured: true,
        };
      }
    }
  } catch {
    // Return unconfigured if system_settings has not been initialized yet
  }

  return {
    alertRecipientEmail: "",
    emails: [],
    configured: false,
  };
}
