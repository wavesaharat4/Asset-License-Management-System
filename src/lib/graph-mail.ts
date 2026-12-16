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
  senderName = process.env.EMAIL_SENDER_NAME?.trim() || "BMSP ITAM"
): string {
  const typeLabel =
    payload.targetType === "HARDWARE_WARRANTY"
      ? "Hardware Warranty"
      : payload.targetType === "OFFICE_ASSET_WARRANTY"
        ? "Office Asset Warranty"
        : "Software License";
  const introText =
    payload.targetType === "HARDWARE_WARRANTY"
      ? "Please be advised that the following IT asset warranty is scheduled to expire soon. Kindly review and prepare renewal if required."
      : payload.targetType === "OFFICE_ASSET_WARRANTY"
        ? "Please be advised that the following office asset warranty is scheduled to expire soon. Kindly review and prepare renewal if required."
        : "Please be advised that the following software license contract is scheduled to expire soon. Kindly review and prepare renewal if required.";

  const urgencyColor =
    payload.thresholdDays === 7
      ? "#b91c1c"
      : payload.thresholdDays === 15
        ? "#b45309"
        : "#1d4ed8";

  const urgencyLabel =
    payload.thresholdDays === 7
      ? "7 Days Remaining · Urgent"
      : `${payload.thresholdDays} Days Remaining`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:'Inter','Segoe UI',system-ui,-apple-system,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">
    <div style="background:#1e293b;color:#ffffff;padding:22px 28px;">
      <div style="font-size:11px;letter-spacing:0.14em;color:#cbd5e1;font-weight:600;text-transform:uppercase;">${escapeHtml(senderName)} · BANGKOK MSP</div>
      <h2 style="margin:6px 0 0 0;font-size:18px;font-weight:600;color:#ffffff;">Expiry Notification (${payload.thresholdDays} Days Remaining)</h2>
    </div>
    <div style="padding:24px 28px;">
      <p style="margin:0 0 18px 0;font-size:13px;color:#475569;line-height:1.55;">
        ${escapeHtml(introText)}
      </p>
      <div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:22px;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr style="background:#f8fafc;">
            <td style="padding:10px 14px;color:#64748b;width:140px;border-bottom:1px solid #e2e8f0;">Alert Type</td>
            <td style="padding:10px 14px;font-weight:600;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(typeLabel)}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;color:#64748b;border-bottom:1px solid #e2e8f0;">Item</td>
            <td style="padding:10px 14px;font-weight:600;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.targetName)}</td>
          </tr>
          <tr style="background:#f8fafc;">
            <td style="padding:10px 14px;color:#64748b;border-bottom:1px solid #e2e8f0;">Expiry Date</td>
            <td style="padding:10px 14px;font-weight:600;color:${urgencyColor};border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.expiryDate)} (${escapeHtml(urgencyLabel)})</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;color:#64748b;">Details</td>
            <td style="padding:10px 14px;color:#334155;">${escapeHtml(payload.details)}</td>
          </tr>
        </table>
      </div>
      <a href="${escapeHtml(payload.appLink)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;">
        Open in BMSP ITAM
      </a>
    </div>
    <div style="background:#f8fafc;padding:14px 28px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
      Automated notification from ${escapeHtml(senderName)} · Please do not reply to this email.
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
  const onBehalfOf = process.env.EMAIL_ON_BEHALF_OF?.trim() || "";
  const fromAddress = onBehalfOf || senderEmail;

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

    const subject = `[BMSP ITAM] ${payload.thresholdDays}-Day Expiry Notice: ${payload.targetName}`;
    const graphUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(senderEmail)}/sendMail`;

    const messagePayload: Record<string, unknown> = {
      subject,
      from: {
        emailAddress: {
          name: senderName,
          address: fromAddress,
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
    };

    if (onBehalfOf && onBehalfOf.toLowerCase() !== senderEmail.toLowerCase()) {
      messagePayload.sender = {
        emailAddress: {
          address: senderEmail,
        },
      };
    }

    const res = await fetch(graphUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: messagePayload,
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
