import nodemailer from "nodemailer";
import { Resend } from "resend";
import { logError } from "@/lib/logError";
import { getAdminEmail } from "@/lib/sessionToken";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function isEmailDeliveryConfigured(): boolean {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  return Boolean(resendKey || (smtpUser && smtpPass));
}

function getFromAddress(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    `CodePalette <${getAdminEmail()}>`
  );
}

// Public DNS-over-HTTPS services, reached by IP address so that no lookup is needed.
const HTTPS_DNS_SERVICES = [
  (host: string) => `https://1.1.1.1/dns-query?name=${encodeURIComponent(host)}&type=A`,
  (host: string) => `https://8.8.8.8/resolve?name=${encodeURIComponent(host)}&type=A`,
];

// Vercel's system resolver can keep failing for mail hosts (getaddrinfo EBUSY)
// while HTTPS works, so the SMTP server's address is looked up over HTTPS instead.
async function resolveOverHttps(host: string): Promise<string> {
  let lastError: unknown = new Error(`No address found for ${host}`);
  for (const service of HTTPS_DNS_SERVICES) {
    try {
      const res = await fetch(service(host), {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(5_000),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTPS DNS returned ${res.status}`);
      const body = (await res.json()) as { Answer?: { type: number; data: string }[] };
      const address = body.Answer?.find((answer) => answer.type === 1)?.data;
      if (address) return address;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

async function deliverEmail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
}) {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const from = getFromAddress();

  if (resendKey) {
    const resend = new Resend(resendKey);
    const { error } = await resend.emails.send({
      from,
      to: [options.to],
      subject: options.subject,
      text: options.text,
      html: options.html,
    });
    if (error) {
      throw new Error(`Resend delivery failed: ${error.message}`);
    }
    return;
  }

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpUser && smtpPass) {
    const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const message = {
      from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    };
    // servername keeps the TLS certificate check on the real host name when
    // connecting to an IP address.
    const send = (host: string) =>
      nodemailer
        .createTransport({
          host,
          servername: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass },
          // Fail within seconds; the library defaults run to minutes.
          dnsTimeout: 5_000,
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 20_000,
        })
        .sendMail(message);

    try {
      await send(smtpHost);
    } catch (err) {
      // EDNS is raised before connecting, so nothing has been sent yet.
      if ((err as { code?: string }).code !== "EDNS") throw err;
      logError("SMTP DNS lookup failed, retrying via HTTPS DNS", err);
      await send(await resolveOverHttps(smtpHost));
    }
    return;
  }

  throw new Error(
    "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM (or SMTP_USER and SMTP_PASS) in your environment variables.",
  );
}

export async function sendOtpVerificationEmail(
  recipientEmail: string,
  otpCode: string,
) {
  const safeEmail = escapeHtml(recipientEmail);
  const safeOtp = escapeHtml(otpCode);

  await deliverEmail({
    to: recipientEmail,
    subject: `${otpCode} is your CodePalette sign-in code`,
    text: [
      "CodePalette Sign-In Verification",
      "",
      `Your 6-digit verification code for ${recipientEmail} is: ${otpCode}`,
      "",
      "This code expires in 5 minutes and can only be used once.",
      "If you did not request this code, you can safely ignore this email.",
    ].join("\n"),
    html: `
      <div style="background:#faf8f4;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1c1a16;">
        <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #ece8e0;border-radius:18px;padding:28px;">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:20px;">
            <span style="display:inline-block;width:28px;height:28px;border-radius:8px;background:#1c1a16;color:#ffffff;text-align:center;line-height:28px;font-weight:700;font-size:14px;">C</span>
            <span style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#1c1a16;">CodePalette</span>
          </div>
          <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#1c1a16;">Verify your email address</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#62605a;">
            Enter the 6-digit one-time code below to sign in to CodePalette as <strong>${safeEmail}</strong>.
          </p>
          <div style="margin:20px 0;padding:18px;border-radius:12px;background:#faf8f4;border:1px solid #e0dbd1;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#1c1a16;">
            ${safeOtp}
          </div>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#8c8980;">
            This code expires in <strong>5 minutes</strong> and is single-use. If you didn't request this sign-in, ignore this message.
          </p>
          <hr style="border:none;border-top:1px solid #ece8e0;margin:22px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#9a958c;">CodePalette Security Notification</p>
        </div>
      </div>
    `,
  });
}

export interface AdminLoginAlertPayload {
  userEmail: string;
  userName: string;
  userId: string;
  loginAtIso: string;
  accountCreatedAtIso: string;
  loginType: "New User" | "Returning User";
  loginMethod: "Google" | "Email OTP" | "Email";
  deviceType: string;
  browser: string;
  os: string;
  location: string;
  eventId: string;
}

export async function sendAdminLoginNotification(
  payload: AdminLoginAlertPayload,
) {
  const recordEmail =
    process.env.LOGIN_RECORD_EMAIL?.trim() || "contact.codepalette@gmail.com";
  const loginDateObj = new Date(payload.loginAtIso);
  const loginDate = loginDateObj.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  });
  const loginTime = `${loginDateObj.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "UTC",
  })} UTC`;
  const accountCreated = new Date(payload.accountCreatedAtIso).toUTCString();

  const rows: [string, string][] = [
    ["User Name", payload.userName],
    ["User Email", payload.userEmail],
    ["User ID", payload.userId],
    ["Login Date", loginDate],
    ["Login Time", loginTime],
    ["Account Created", accountCreated],
    ["Login Type", payload.loginType],
    ["Login Method", payload.loginMethod],
    ["Device Type", payload.deviceType],
    ["Browser", payload.browser],
    ["Operating System", payload.os],
    ["Approximate Location", payload.location],
    ["Login Event ID", payload.eventId],
  ];

  const text = [
    "New Login Detected | CodePalette",
    "",
    ...rows.map(([label, val]) => `${label}: ${val}`),
    "",
    "CodePalette Security Notification",
  ].join("\n");

  const htmlRows = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#76716a;font-size:13px;width:165px;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#1c1a16;font-size:13px;font-weight:600;word-break:break-word;">${escapeHtml(val)}</td>
        </tr>
      `,
    )
    .join("");

  const html = `
    <div style="background:#faf8f4;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1c1a16;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #ece8e0;border-radius:18px;padding:28px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
          <span style="display:inline-block;width:30px;height:30px;border-radius:9px;background:#1c1a16;color:#ffffff;text-align:center;line-height:30px;font-weight:700;font-size:15px;">C</span>
          <span style="font-size:19px;font-weight:700;letter-spacing:-0.02em;color:#1c1a16;">CodePalette</span>
        </div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:700;color:#1c1a16;">New Login Detected</h1>
        <p style="margin:0 0 18px;font-size:14px;color:#62605a;">
          A user has successfully verified their email OTP and signed into CodePalette.
        </p>
        <table style="width:100%;border-collapse:collapse;background:#faf8f4;border:1px solid #ece8e0;border-radius:12px;overflow:hidden;">
          ${htmlRows}
        </table>
        <hr style="border:none;border-top:1px solid #ece8e0;margin:22px 0 14px;" />
        <p style="margin:0;font-size:12px;color:#9a958c;">CodePalette Security Notification</p>
      </div>
    </div>
  `;

  await deliverEmail({
    to: recordEmail,
    subject: "New User Login | CodePalette",
    text,
    html,
  });
}
