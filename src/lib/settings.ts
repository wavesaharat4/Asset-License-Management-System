import { query } from "@/lib/db";

export const ALERT_RECIPIENT_SETTING_KEY = "alert_recipient_email";

export interface AlertRecipientConfig {
  alertRecipientEmail: string;
  emails: string[];
  source: "database" | "env";
  envDefault: string;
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
  const envDefault =
    process.env.ALERT_RECIPIENT_EMAIL?.trim() ||
    process.env.AZURE_MAILBOX?.trim() ||
    "it-admin@bmsp.co.th";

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
          source: "database",
          envDefault,
        };
      }
    }
  } catch {
    // Fallback gracefully to env if system_settings has not been initialized yet
  }

  const emails = parseEmailList(envDefault);
  return {
    alertRecipientEmail: emails.join(", "),
    emails,
    source: "env",
    envDefault,
  };
}
