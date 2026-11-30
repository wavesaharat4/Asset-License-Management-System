import type { AlertTargetType } from "@/types/itam";

export interface ExpiryEmailPayload {
  targetType: AlertTargetType;
  targetName: string;
  thresholdDays: 30 | 15 | 7;
  expiryDate: string;
  recipientEmails: string[];
  details: string;
  appLink: string;
}

export interface SendMailResult {
  success: boolean;
  isMock: boolean;
  emailHtml: string;
  errorMessage?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildExpiryAlertHtml(
  payload: ExpiryEmailPayload,
  senderName = process.env.EMAIL_SENDER_NAME?.trim() || "BMSP ITAM AlertService"
): string {
  const typeLabel =
    payload.targetType === "HARDWARE_WARRANTY"
      ? "การรับประกันอุปกรณ์ฮาร์ดแวร์ (Hardware Warranty)"
      : "สิทธิ์การใช้งานซอฟต์แวร์ (Software License)";

  const urgencyColor =
    payload.thresholdDays === 7
      ? "#dc2626"
      : payload.thresholdDays === 15
        ? "#d97706"
        : "#0284c7";

  return `<!DOCTYPE html>
<html lang="th">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:'Segoe UI',Tahoma,sans-serif;color:#0f172a;">
  <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;">
    <div style="background:#0f172a;color:#ffffff;padding:20px 24px;">
      <div style="font-size:12px;letter-spacing:1px;color:#38bdf8;font-weight:700;">${escapeHtml(senderName.toUpperCase())}</div>
      <h2 style="margin:6px 0 0 0;font-size:18px;">แจ้งเตือนวันหมดอายุล่วงหน้า ${payload.thresholdDays} วัน</h2>
    </div>
    <div style="padding:24px;">
      <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:${urgencyColor};color:#ffffff;font-size:12px;font-weight:700;margin-bottom:16px;">
        ครบกำหนดในอีก ${payload.thresholdDays} วัน (${escapeHtml(payload.expiryDate)})
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
        <tr>
          <td style="padding:8px 0;color:#64748b;width:150px;border-bottom:1px solid #e2e8f0;">ประเภทการแจ้งเตือน</td>
          <td style="padding:8px 0;font-weight:600;border-bottom:1px solid #e2e8f0;">${escapeHtml(typeLabel)}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#64748b;border-bottom:1px solid #e2e8f0;">รายการ</td>
          <td style="padding:8px 0;font-weight:700;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.targetName)}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#64748b;border-bottom:1px solid #e2e8f0;">วันหมดอายุ</td>
          <td style="padding:8px 0;font-weight:600;color:${urgencyColor};border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.expiryDate)}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#64748b;">รายละเอียดเพิ่มเติม</td>
          <td style="padding:8px 0;">${escapeHtml(payload.details)}</td>
        </tr>
      </table>
      <a href="${escapeHtml(payload.appLink)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;">
        เปิดดูรายการในระบบ BMSP ITAM
      </a>
    </div>
    <div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      ส่งอัตโนมัติจาก ${escapeHtml(senderName)} via Microsoft Graph API · Asia/Bangkok (UTC+7)
    </div>
  </div>
</body>
</html>`;
}

async function fetchEntraAccessToken(
  tenantId: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`;
  const form = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || "Failed to obtain Entra ID access token"
    );
  }
  return String(data.access_token);
}

export async function sendExpiryAlertMail(
  payload: ExpiryEmailPayload
): Promise<SendMailResult> {
  const senderName =
    process.env.EMAIL_SENDER_NAME?.trim() || "BMSP ITAM AlertService";
  const emailHtml = buildExpiryAlertHtml(payload, senderName);

  const mockFlag = process.env.GRAPH_MOCK_MODE === "true";
  const tenantId = process.env.AZURE_TENANT_ID?.trim() || "";
  const clientId = process.env.AZURE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.AZURE_CLIENT_SECRET?.trim() || "";
  const senderEmail =
    process.env.AZURE_MAILBOX?.trim() ||
    process.env.GRAPH_SENDER_EMAIL?.trim() ||
    "it-alerts@bmsp.co.th";

  // Mock/Demo mode when GRAPH_MOCK_MODE=true or Azure credentials are empty
  if (mockFlag || !tenantId || !clientId || !clientSecret) {
    return {
      success: true,
      isMock: true,
      emailHtml,
    };
  }

  try {
    const accessToken = await fetchEntraAccessToken(
      tenantId,
      clientId,
      clientSecret
    );

    const subject = `[BMSP ITAM] แจ้งเตือนล่วงหน้า ${payload.thresholdDays} วัน: ${payload.targetName}`;
    const graphUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(senderEmail)}/sendMail`;

    const res = await fetch(graphUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          subject,
          from: {
            emailAddress: {
              name: senderName,
              address: senderEmail,
            },
          },
          body: {
            contentType: "HTML",
            content: emailHtml,
          },
          toRecipients: payload.recipientEmails.map((address) => ({
            emailAddress: {
              address,
            },
          })),
        },
        saveToSentItems: true,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        success: false,
        isMock: false,
        emailHtml,
        errorMessage: `Graph API ${res.status}: ${errText.slice(0, 300)}`,
      };
    }

    return {
      success: true,
      isMock: false,
      emailHtml,
    };
  } catch (err) {
    return {
      success: false,
      isMock: false,
      emailHtml,
      errorMessage:
        err instanceof Error ? err.message : "Microsoft Graph sendMail error",
    };
  }
}
