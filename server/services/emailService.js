const nodemailer = require("nodemailer");
const {
  GMAIL_USER,
  GMAIL_APP_PASSWORD,
  GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET,
  GMAIL_REFRESH_TOKEN,
  EMAIL_FROM,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  CLIENT_ORIGIN,
  NODE_ENV,
  OTP_EXPIRY_MINUTES,
} = require("../config/env");

/**
 * Escapes HTML special characters for safe interpolation in email templates.
 */
function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds an email service instance using Gmail REST API (OAuth2 over HTTPS) with
 * optional Gmail SMTP fallback (supports transporter / fetchImpl injection for tests).
 */
function createEmailService(config = {}) {
  const gmailUser = config.gmailUser !== undefined ? config.gmailUser : GMAIL_USER;
  const gmailAppPassword =
    config.gmailAppPassword !== undefined ? config.gmailAppPassword : GMAIL_APP_PASSWORD;
  const fromEmail =
    config.fromEmail || EMAIL_FROM || (gmailUser ? `LearnFlow <${gmailUser}>` : "");
  const smtpHost = config.smtpHost || SMTP_HOST;
  const smtpPort = config.smtpPort || SMTP_PORT;
  const smtpSecure = config.smtpSecure !== undefined ? config.smtpSecure : SMTP_SECURE;
  const hasExplicitSmtpOverride =
    config.transporter !== undefined ||
    config.gmailUser !== undefined ||
    config.gmailAppPassword !== undefined;
  const gmailClientId =
    config.gmailClientId !== undefined
      ? config.gmailClientId
      : hasExplicitSmtpOverride
      ? ""
      : GMAIL_CLIENT_ID;
  const gmailClientSecret =
    config.gmailClientSecret !== undefined
      ? config.gmailClientSecret
      : hasExplicitSmtpOverride
      ? ""
      : GMAIL_CLIENT_SECRET;
  const gmailRefreshToken =
    config.gmailRefreshToken !== undefined
      ? config.gmailRefreshToken
      : hasExplicitSmtpOverride
      ? ""
      : GMAIL_REFRESH_TOKEN;
  const hasGmailApiConfig = Boolean(gmailClientId && gmailClientSecret && gmailRefreshToken);
  const fetchImpl = config.fetchImpl || globalThis.fetch;
  const clientOrigin = config.clientOrigin || CLIENT_ORIGIN;
  const nodeEnv = config.nodeEnv || NODE_ENV;
  const expiryMinutes = config.expiryMinutes || OTP_EXPIRY_MINUTES;

  let cachedAccessToken = null;
  let cachedTokenExpiresAt = 0;

  let transporter = config.transporter || null;
  if (!transporter && gmailUser && gmailAppPassword) {
    transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ""),
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }

  function buildRawMimeMessage({ from, to, subject, html, text }) {
    const boundary = `learnflow_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const encodedSubject = `=?UTF-8?B?${Buffer.from(String(subject || ""), "utf8").toString("base64")}?=`;
    const plainBody = Buffer.from(String(text || ""), "utf8").toString("base64");
    const htmlBody = Buffer.from(String(html || ""), "utf8").toString("base64");

    const lines = [
      ...(from ? [`From: ${from}`] : []),
      `To: ${to}`,
      `Subject: ${encodedSubject}`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      plainBody,
      "",
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      htmlBody,
      "",
      `--${boundary}--`,
    ];

    return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
  }

  async function getGmailAccessToken() {
    if (cachedAccessToken && Date.now() < cachedTokenExpiresAt) {
      return cachedAccessToken;
    }
    if (typeof fetchImpl !== "function") {
      throw new Error("Global fetch is unavailable for Gmail API.");
    }
    const body = new URLSearchParams({
      client_id: gmailClientId,
      client_secret: gmailClientSecret,
      refresh_token: gmailRefreshToken,
      grant_type: "refresh_token",
    });

    const tokenRes = await fetchImpl("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      const errMsg =
        tokenData?.error_description || tokenData?.error || `OAuth2 HTTP ${tokenRes.status}`;
      throw new Error(`Gmail API token error: ${errMsg}`);
    }

    const expiresInSec = Number(tokenData.expires_in) || 3500;
    cachedAccessToken = tokenData.access_token;
    cachedTokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 60) * 1000;
    return cachedAccessToken;
  }

  async function sendViaGmailApi({ to, subject, html, text }) {
    const accessToken = await getGmailAccessToken();
    const raw = buildRawMimeMessage({
      from: fromEmail || gmailUser,
      to,
      subject,
      html,
      text,
    });

    const sendRes = await fetchImpl(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
        signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
      }
    );
    const sendData = await sendRes.json().catch(() => ({}));
    if (!sendRes.ok) {
      const errMsg = sendData?.error?.message || `Gmail API HTTP ${sendRes.status}`;
      throw new Error(errMsg);
    }
    return { messageId: sendData.id || "gmail-api-sent", provider: "gmail-api" };
  }

  async function dispatchEmail({ to, subject, html, text, devNote }) {
    if (hasGmailApiConfig && !config.transporter) {
      return sendViaGmailApi({ to, subject, html, text });
    }

    if (!transporter) {
      if (nodeEnv === "production") {
        throw new Error(
          "GMAIL_USER and GMAIL_APP_PASSWORD must be configured (or set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN)."
        );
      }
      console.warn(
        `[EMAIL DEV FALLBACK] Gmail credentials not set. Skipping email to ${to} (${subject}). ${devNote || ""}`
      );
      return { messageId: "dev-fallback", mocked: true };
    }

    const info = await transporter.sendMail({
      from: fromEmail,
      to,
      subject,
      html,
      text,
    });

    return info;
  }

  async function sendOtpEmail({ to, name, otp, purpose }) {
    const isRegister = purpose === "register";
    const isReset = purpose === "reset";
    const safeName = escapeHtml(name || "there");
    const safeOtp = escapeHtml(otp);
    const subject = isRegister
      ? "Verify your LearnFlow account"
      : isReset
      ? "Reset your LearnFlow password"
      : "Your LearnFlow login verification code";
    const heading = isRegister
      ? "Verify Your Email"
      : isReset
      ? "Password Reset Code"
      : "Login Verification Code";
    const intro = isRegister
      ? "Use the one-time verification code below to complete your LearnFlow registration:"
      : isReset
      ? "Use the one-time verification code below to reset your LearnFlow password:"
      : "Use the one-time verification code below to finish signing in to your LearnFlow account:";

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow</p>
        <h2 style="margin: 0 0 12px; font-size: 22px;">${heading}</h2>
        <p style="margin: 0 0 16px; color: #334155;">Hi ${safeName},</p>
        <p style="margin: 0 0 20px; color: #334155;">${intro}</p>
        <div style="text-align: center; margin: 24px 0; padding: 16px; background: #f8fafc; border: 1px dashed #94a3b8; border-radius: 10px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a; font-family: monospace;">${safeOtp}</span>
        </div>
        <p style="margin: 0 0 8px; font-size: 14px; color: #475569;">This code expires in <strong>${expiryMinutes} minutes</strong>.</p>
        <p style="margin: 0; font-size: 13px; color: #64748b;">If you did not request this code, you can safely ignore this email.</p>
      </div>
    `;

    const text = `Hi ${name || "there"},\n\n${intro}\n\nVerification Code: ${otp}\n\nThis code expires in ${expiryMinutes} minutes. If you did not request this, you can safely ignore this email.`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
      devNote: `OTP=${otp}`,
    });
  }

  async function sendWelcomeEmail({ to, name, role }) {
    const safeName = escapeHtml(name || "Learner");
    const primaryOrigin = String(clientOrigin || "").split(",")[0].trim().replace(/\/+$/, "");
    const isInstructor = role === "instructor";
    const dashboardUrl = isInstructor ? `${primaryOrigin}/instructor` : `${primaryOrigin}/courses`;
    const ctaLabel = isInstructor ? "Open Instructor Panel" : "Browse Courses";
    const roleSummary = isInstructor
      ? "You can now create, edit, and publish courses for students on LearnFlow."
      : "You can now explore published courses and start learning on LearnFlow.";

    const subject = "Welcome to LearnFlow!";
    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow</p>
        <h2 style="margin: 0 0 12px; font-size: 22px;">Welcome aboard, ${safeName}!</h2>
        <p style="margin: 0 0 16px; color: #334155;">Your email is verified and your <strong>${escapeHtml(role || "student")}</strong> account is ready.</p>
        <p style="margin: 0 0 24px; color: #334155;">${roleSummary}</p>
        <a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; padding: 12px 20px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">${ctaLabel}</a>
        <p style="margin: 24px 0 0; font-size: 13px; color: #64748b;">Happy learning,<br/>The LearnFlow Team</p>
      </div>
    `;

    const text = `Welcome aboard, ${name || "Learner"}!\n\nYour email is verified and your ${role || "student"} account is ready. ${roleSummary}\n\nGet started: ${dashboardUrl}`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
    });
  }

  async function sendNewVideoEmail({ to, name, courseTitle, videoTitle, courseId }) {
    const safeName = escapeHtml(name || "Student");
    const safeCourse = escapeHtml(courseTitle);
    const safeVideo = escapeHtml(videoTitle);
    const primaryOrigin = String(clientOrigin || "").split(",")[0].trim().replace(/\/+$/, "");
    const courseUrl = `${primaryOrigin}/course-details?id=${encodeURIComponent(courseId)}`;
    const subject = `New video in ${courseTitle}: ${videoTitle}`;

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow</p>
        <h2 style="margin: 0 0 12px; font-size: 20px;">New Course Video Published</h2>
        <p style="margin: 0 0 12px; color: #334155;">Hi ${safeName},</p>
        <p style="margin: 0 0 20px; color: #334155;">Your instructor just published a new video <strong>"${safeVideo}"</strong> in <strong>${safeCourse}</strong>.</p>
        <a href="${escapeHtml(courseUrl)}" style="display: inline-block; padding: 12px 20px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">Watch Now</a>
      </div>
    `;

    const text = `Hi ${name || "Student"},\n\nA new video "${videoTitle}" was published in "${courseTitle}".\n\nWatch now: ${courseUrl}`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
    });
  }

  async function sendPasswordResetEmail({ to, name }) {
    const safeName = escapeHtml(name || "there");
    const primaryOrigin = String(clientOrigin || "").split(",")[0].trim().replace(/\/+$/, "");
    const loginUrl = `${primaryOrigin}/login`;
    const subject = "Your LearnFlow password was reset";

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow</p>
        <h2 style="margin: 0 0 12px; font-size: 20px;">Password Reset Successful</h2>
        <p style="margin: 0 0 12px; color: #334155;">Hi ${safeName},</p>
        <p style="margin: 0 0 20px; color: #334155;">Your LearnFlow account password has been successfully updated. You can now sign in with your new password.</p>
        <a href="${escapeHtml(loginUrl)}" style="display: inline-block; padding: 12px 20px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">Go to Login</a>
        <p style="margin: 24px 0 0; font-size: 13px; color: #64748b;">If you did not make this change, please contact an administrator immediately.</p>
      </div>
    `;

    const text = `Hi ${name || "there"},\n\nYour LearnFlow account password has been successfully reset. You can now log in at ${loginUrl}.`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
    });
  }

  async function sendLoginAlertEmail({ to, name, role, timestamp = new Date() }) {
    const safeName = escapeHtml(name || "there");
    const safeRole = escapeHtml(role || "user");
    const formattedTime = escapeHtml(new Date(timestamp).toLocaleString("en-US", { timeZoneName: "short" }));
    const primaryOrigin = String(clientOrigin || "").split(",")[0].trim().replace(/\/+$/, "");
    const loginUrl = `${primaryOrigin}/login`;
    const subject = "Successful sign-in to your LearnFlow account";

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow</p>
        <h2 style="margin: 0 0 12px; font-size: 20px;">Successful Account Sign-In</h2>
        <p style="margin: 0 0 12px; color: #334155;">Hi ${safeName},</p>
        <p style="margin: 0 0 16px; color: #334155;">You have successfully signed in to your LearnFlow <strong>${safeRole}</strong> account.</p>
        <div style="padding: 12px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin: 0 0 20px; font-size: 14px; color: #334155;">
          <strong>Signed in at:</strong> ${formattedTime}
        </div>
        <p style="margin: 0; font-size: 13px; color: #64748b;">If this was not you, please reset your password immediately at <a href="${escapeHtml(loginUrl)}" style="color: #2563eb;">${escapeHtml(loginUrl)}</a> or contact an administrator.</p>
      </div>
    `;

    const text = `Hi ${name || "there"},\n\nYou have successfully signed in to your LearnFlow ${role || "user"} account at ${new Date(timestamp).toLocaleString()}.\n\nIf this was not you, please reset your password immediately at ${loginUrl} or contact an administrator.`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
    });
  }

  async function sendCertificateRevokedEmail({
    to,
    name,
    courseTitle,
    certificateCode,
    instructorName,
    instructorEmail,
  }) {
    const safeName = escapeHtml(name || "Student");
    const safeCourse = escapeHtml(courseTitle || "your course");
    const safeCertCode = escapeHtml(certificateCode || "");
    const safeInstructorName = escapeHtml(instructorName || "your course instructor");
    const safeInstructorEmail = instructorEmail ? escapeHtml(instructorEmail) : "";
    const contactDetail = safeInstructorEmail
      ? `${safeInstructorName} (${safeInstructorEmail})`
      : safeInstructorName;
    const textContactDetail = instructorEmail
      ? `${instructorName || "your course instructor"} (${instructorEmail})`
      : instructorName || "your course instructor";

    const subject = `Certificate Notice: ${courseTitle || "Course Certificate"} Removed`;

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow</p>
        <h2 style="margin: 0 0 12px; font-size: 20px;">Certificate Removed by Administrator</h2>
        <p style="margin: 0 0 12px; color: #334155;">Hi ${safeName},</p>
        <p style="margin: 0 0 16px; color: #334155;">Your certificate${safeCertCode ? ` (<strong>${safeCertCode}</strong>)` : ""} for <strong>${safeCourse}</strong> has been deleted by an administrator.</p>
        <p style="margin: 0 0 16px; color: #334155;">If you believe this was done in error or there is a misunderstanding, please contact your instructor: <strong>${contactDetail}</strong>.</p>
        <p style="margin: 24px 0 0; font-size: 13px; color: #64748b;">Regards,<br/>The LearnFlow Team</p>
      </div>
    `;

    const text = `Hi ${name || "Student"},\n\nYour certificate${certificateCode ? ` (${certificateCode})` : ""} for "${courseTitle || "your course"}" has been deleted by an administrator.\n\nPlease contact your instructor (${textContactDetail}) if there is a misunderstanding.`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
    });
  }

  async function sendAdminReportEmail({ to, adminName, reporterName, reporterEmail, category, subject: reportSubject, message }) {
    const safeAdmin = escapeHtml(adminName || "Admin");
    const safeReporter = escapeHtml(reporterName || "User");
    const safeReporterEmail = escapeHtml(reporterEmail || "");
    const safeCategory = escapeHtml(category || "Complaint");
    const safeReportSubject = escapeHtml(reportSubject || "New Report");
    const safeMessage = escapeHtml(message || "");
    const primaryOrigin = String(clientOrigin || "").split(",")[0].trim().replace(/\/+$/, "");
    const reportsUrl = `${primaryOrigin}/admin?tab=reports`;
    const subject = `[LearnFlow Report] ${category || "Complaint"}: ${reportSubject}`;

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin: 0 0 8px;">LearnFlow Admin Alert</p>
        <h2 style="margin: 0 0 12px; font-size: 20px;">New Contact Us Report Filed</h2>
        <p style="margin: 0 0 16px; color: #334155;">Hi ${safeAdmin}, a new <strong>${safeCategory}</strong> report was submitted via Contact Us.</p>
        <div style="padding: 14px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin: 0 0 20px; font-size: 14px; color: #334155;">
          <p style="margin: 0 0 6px;"><strong>From:</strong> ${safeReporter} (${safeReporterEmail})</p>
          <p style="margin: 0 0 6px;"><strong>Category:</strong> ${safeCategory}</p>
          <p style="margin: 0 0 10px;"><strong>Subject:</strong> ${safeReportSubject}</p>
          <p style="margin: 0; white-space: pre-wrap;">${safeMessage}</p>
        </div>
        <a href="${escapeHtml(reportsUrl)}" style="display: inline-block; padding: 12px 20px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">Review in Admin Reports</a>
      </div>
    `;

    const text = `Hi ${adminName || "Admin"},\n\nA new ${category || "Complaint"} report was filed on LearnFlow.\n\nFrom: ${reporterName} (${reporterEmail})\nSubject: ${reportSubject}\n\n${message}\n\nReview in Admin Reports: ${reportsUrl}`;

    return dispatchEmail({
      to,
      subject,
      html,
      text,
    });
  }

  return {
    sendOtpEmail,
    sendWelcomeEmail,
    sendNewVideoEmail,
    sendPasswordResetEmail,
    sendLoginAlertEmail,
    sendCertificateRevokedEmail,
    sendAdminReportEmail,
  };
}

const defaultEmailService = createEmailService();

module.exports = {
  createEmailService,
  sendOtpEmail: defaultEmailService.sendOtpEmail,
  sendWelcomeEmail: defaultEmailService.sendWelcomeEmail,
  sendNewVideoEmail: defaultEmailService.sendNewVideoEmail,
  sendPasswordResetEmail: defaultEmailService.sendPasswordResetEmail,
  sendLoginAlertEmail: defaultEmailService.sendLoginAlertEmail,
  sendCertificateRevokedEmail: defaultEmailService.sendCertificateRevokedEmail,
  sendAdminReportEmail: defaultEmailService.sendAdminReportEmail,
};
