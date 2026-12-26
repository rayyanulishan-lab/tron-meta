import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

export type MailConfig = {
  host: string;
  port: number;
  username: string;
  password: string;
  sender_name: string;
  from_email: string;
};

function envConfig(): MailConfig | null {
  const username = Deno.env.get("SMTP_USER") ?? Deno.env.get("ZOHO_MAIL_USER") ?? "";
  const password = Deno.env.get("SMTP_PASS") ?? Deno.env.get("ZOHO_MAIL_PASSWORD") ?? "";
  if (!username || !password) return null;
  return {
    host: Deno.env.get("SMTP_HOST") ?? "smtppro.zoho.com",
    port: Number(Deno.env.get("SMTP_PORT") ?? "465"),
    username,
    password,
    sender_name: "TRON Meta",
    from_email: username,
  };
}

/** Loads SMTP config saved from the admin panel, falling back to project secrets. */
export async function loadMailConfig(): Promise<MailConfig | null> {
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (url && key) {
      const db = createClient(url, key, { auth: { persistSession: false } });
      const { data } = await db.from("smtp_settings").select("*").eq("id", true).maybeSingle();
      if (data && data.enabled && data.host && data.username && data.password) {
        return {
          host: String(data.host),
          port: Number(data.port ?? 465),
          username: String(data.username),
          password: String(data.password),
          sender_name: String(data.sender_name ?? "TRON Meta"),
          from_email: String(data.from_email || data.username),
        };
      }
    }
  } catch (err) {
    console.error("smtp settings load failed", err);
  }
  return envConfig();
}

export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendMailWith(cfg: MailConfig, to: string, subject: string, html: string) {
  if (!to) throw new Error("Recipient email is missing");

  const client = new SMTPClient({
    connection: {
      hostname: cfg.host,
      port: cfg.port,
      tls: cfg.port === 465,
      auth: { username: cfg.username, password: cfg.password },
    },
  });

  try {
    await client.send({ from: `${cfg.sender_name} <${cfg.from_email}>`, to, subject, html });
  } finally {
    try {
      await client.close();
    } catch {
      // ignore close errors
    }
  }
}

export async function sendMail(to: string, subject: string, html: string) {
  const cfg = await loadMailConfig();
  if (!cfg) throw new Error("Email sender is not configured — add SMTP details in the admin panel");
  await sendMailWith(cfg, to, subject, html);
}


function shell(title: string, badge: string, body: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;padding:32px 16px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#0f1117;border-radius:14px;overflow:hidden;border:1px solid #1f2430;">
  <tr><td style="background:linear-gradient(135deg,#e60023 0%,#8b0014 100%);padding:28px 30px;text-align:center;">
    <h1 style="margin:0;color:#ffffff;font-size:26px;letter-spacing:1px;">TRON META</h1>
    <p style="margin:8px 0 0;color:rgba(255,255,255,.88);font-size:13px;">${esc(badge)}</p>
  </td></tr>
  <tr><td style="padding:32px 30px;color:#e6e8ee;font-size:15px;line-height:1.7;">${body}</td></tr>
  <tr><td style="padding:22px 30px;background:#0a0c11;border-top:1px solid #1f2430;text-align:center;">
    <p style="margin:0 0 6px;color:#9aa3b2;font-size:12px;">This is an automated message from TRON Meta. Please do not reply.</p>
    <p style="margin:0;color:#5d6675;font-size:11px;">&copy; ${new Date().getFullYear()} TRON Meta. All rights reserved.</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function rows(items: Array<[string, string]>) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="background:#161a23;border:1px solid #222836;border-radius:10px;padding:6px 14px;margin:18px 0;">
  ${items
    .map(
      ([k, v]) =>
        `<tr><td style="padding:9px 0;color:#9aa3b2;font-size:13px;">${esc(k)}</td><td style="padding:9px 0;color:#ffffff;font-size:13px;text-align:right;word-break:break-all;">${esc(v)}</td></tr>`,
    )
    .join("")}
</table>`;
}

export function depositApprovedEmail(p: {
  username: string;
  amount: number | string;
  method?: string | null;
  txid?: string | null;
  date: string;
  balance?: number | null;
}) {
  const body = `
  <p style="margin:0 0 6px;font-size:18px;color:#ffffff;">Hello <strong>${esc(p.username)}</strong>,</p>
  <p style="margin:0 0 18px;color:#c3c9d6;">Your deposit has been <strong style="color:#22c55e;">confirmed</strong> and the funds are now available in your TRON Meta wallet.</p>
  <div style="text-align:center;margin:22px 0;">
    <span style="display:inline-block;background:#122a19;border:1px solid #1f6f3c;color:#22c55e;font-size:30px;font-weight:bold;padding:14px 30px;border-radius:12px;">+ $${esc(p.amount)}</span>
  </div>
  ${rows([
    ["Account", p.username],
    ["Amount", `$${p.amount}`],
    ["Method", p.method || "Crypto"],
    ["Transaction ID", p.txid || "—"],
    ["Status", "Confirmed"],
    ["Date", p.date],
    ...(p.balance != null ? ([["New balance", `$${p.balance}`]] as Array<[string, string]>) : []),
  ])}
  <p style="margin:18px 0 0;color:#9aa3b2;font-size:13px;">If you did not make this deposit, contact our support team immediately.</p>`;
  return shell("Deposit Confirmed", "Deposit Confirmation", body);
}

export function withdrawalPasswordEmail(p: { username: string; password: string; date: string }) {
  const body = `
  <p style="margin:0 0 6px;font-size:18px;color:#ffffff;">Hello <strong>${esc(p.username)}</strong>,</p>
  <p style="margin:0 0 18px;color:#c3c9d6;">Your withdrawal password request has been <strong style="color:#22c55e;">approved</strong>. Use the password below to confirm withdrawals from your account.</p>
  <div style="text-align:center;margin:24px 0;">
    <span style="display:inline-block;background:#1b1420;border:1px solid #e60023;color:#ffffff;font-size:32px;font-weight:bold;letter-spacing:8px;padding:16px 28px;border-radius:12px;">${esc(p.password)}</span>
  </div>
  ${rows([
    ["Account", p.username],
    ["Status", "Approved"],
    ["Issued", p.date],
  ])}
  <p style="margin:18px 0 0;color:#f59e0b;font-size:13px;">Keep this password private. TRON Meta staff will never ask you for it.</p>`;
  return shell("Withdrawal Password Approved", "Withdrawal Security", body);
}
