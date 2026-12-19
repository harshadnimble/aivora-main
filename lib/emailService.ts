import dns from "node:dns/promises";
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

export function getEmailConfigDiagnostics(): {
  configured: boolean;
  provider: "resend" | "smtp" | "none";
  missingVars: string[];
  adminEmail: string;
} {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.EMAIL_FROM?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const adminEmail =
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFY_EMAIL?.trim() ||
    process.env.LOGIN_RECORD_EMAIL?.trim() ||
    getAdminEmail();

  if (resendKey) {
    const missingVars =
      process.env.NODE_ENV === "production" && !emailFrom ? ["EMAIL_FROM"] : [];
    return {
      configured: missingVars.length === 0,
      provider: "resend",
      missingVars,
      adminEmail,
    };
  }

  if (smtpUser && smtpPass) {
    return {
      configured: true,
      provider: "smtp",
      missingVars: [],
      adminEmail,
    };
  }

  const missingVars: string[] = [];
  if (!smtpUser) missingVars.push("SMTP_USER");
  if (!smtpPass) missingVars.push("SMTP_PASS (Gmail App Password) or RESEND_API_KEY");
  return {
    configured: false,
    provider: "none",
    missingVars,
    adminEmail,
  };
}

export function isEmailDeliveryConfigured(): boolean {
  return getEmailConfigDiagnostics().configured;
}

function getFromAddress(): string {
  if (process.env.NODE_ENV === "production" && process.env.RESEND_API_KEY?.trim() && !process.env.EMAIL_FROM?.trim()) {
    throw new Error("EMAIL_FROM is not configured. Set it to info@codepalette.co.in in production.");
  }
  const configured =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    `CodePalette <${getAdminEmail()}>`;
  // Vercel values are commonly pasted with surrounding quotes. Remove only
  // matching wrappers; reject line breaks and malformed sender values before
  // they reach either provider.
  const from = configured.replace(/^(?:"([\s\S]*)"|'([\s\S]*)'|`([\s\S]*)`)$/, (_, double, single, backtick) =>
    double ?? single ?? backtick,
  ).trim();
  const bareEmail = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;
  const namedEmail = /^.{1,100}<([^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)>$/;
  if (/[\r\n\u0000]/.test(from) || (!bareEmail.test(from) && !namedEmail.test(from))) {
    throw new Error("EMAIL_FROM is invalid. Set it to a valid email address, for example info@codepalette.co.in.");
  }
  return from;
}

// Ways to find the SMTP server's address without the system resolver, tried in
// order. Vercel's resolver can keep failing for mail hosts (getaddrinfo EBUSY).
const PUBLIC_DNS_SERVERS = ["1.1.1.1", "8.8.8.8"];
const HTTPS_DNS_URLS = [
  "https://1.1.1.1/dns-query?ct=application/dns-json&type=A&name=",
  "https://8.8.8.8/resolve?type=A&name=",
  "https://cloudflare-dns.com/dns-query?ct=application/dns-json&type=A&name=",
  "https://dns.google/resolve?type=A&name=",
];

async function queryPublicDns(host: string): Promise<string> {
  const resolver = new dns.Resolver({ timeout: 3_000, tries: 1 });
  resolver.setServers(PUBLIC_DNS_SERVERS);
  const [address] = await resolver.resolve4(host);
  if (!address) throw new Error("no A record");
  return address;
}

async function queryHttpsDns(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { accept: "application/dns-json" },
    signal: AbortSignal.timeout(5_000),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 80)}`);
  const body = JSON.parse(text) as { Answer?: { type: number; data: string }[] };
  const address = body.Answer?.find((answer) => answer.type === 1)?.data;
  if (!address) throw new Error("no A record");
  return address;
}

async function resolveWithoutSystemDns(host: string): Promise<string> {
  const attempts: [string, () => Promise<string>][] = [
    ["public DNS", () => queryPublicDns(host)],
    ...HTTPS_DNS_URLS.map((url): [string, () => Promise<string>] => [
      new URL(url).host,
      () => queryHttpsDns(url + encodeURIComponent(host)),
    ]),
  ];
  const failures: string[] = [];
  for (const [name, attempt] of attempts) {
    try {
      return await attempt();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      const code = (err as { code?: string; cause?: { code?: string } }).code ??
        (err as { cause?: { code?: string } }).cause?.code;
      failures.push(`${name}: ${reason}${code ? ` [${code}]` : ""}`);
    }
  }
  throw new Error(`Could not find the address of ${host}. ${failures.join("; ")}`);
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
      const safeError = new Error(`Resend delivery failed: ${error.message}`);
      Object.assign(safeError, {
        provider: "Resend",
        providerName: error.name,
        statusCode: error.statusCode,
      });
      throw safeError;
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
      logError("SMTP DNS lookup failed, trying public DNS", err);
      await send(await resolveWithoutSystemDns(smtpHost));
    }
    return;
  }

  throw new Error(
    "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM (or SMTP_USER and SMTP_PASS Gmail App Password) in your environment variables.",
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
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFY_EMAIL?.trim() ||
    process.env.LOGIN_RECORD_EMAIL?.trim() ||
    getAdminEmail();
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
