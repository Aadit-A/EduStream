const assert = require("node:assert/strict");
const test = require("node:test");
const { generateOtpCode, hashOtp, verifyOtpHash } = require("../utils/otp");
const { createEmailService } = require("../services/emailService");

test("1. generates 6-digit numeric OTP codes", () => {
  const codes = new Set();
  for (let i = 0; i < 20; i += 1) {
    const code = generateOtpCode();
    assert.match(code, /^\d{6}$/);
    codes.add(code);
  }
  assert.ok(codes.size > 1, "Generated OTP codes should vary across calls");
});

test("2. hashes and verifies OTP bound to email and purpose", () => {
  const email = "Student@EduStream.io";
  const otp = "482910";
  const hash = hashOtp(email, otp, "register", "test_secret_key_at_least_32_characters");

  assert.notEqual(hash, otp);
  assert.equal(
    verifyOtpHash("student@edustream.io", otp, "register", hash, "test_secret_key_at_least_32_characters"),
    true
  );
  assert.equal(
    verifyOtpHash("student@edustream.io", "000000", "register", hash, "test_secret_key_at_least_32_characters"),
    false
  );
  assert.equal(
    verifyOtpHash("other@edustream.io", otp, "register", hash, "test_secret_key_at_least_32_characters"),
    false
  );
  assert.equal(
    verifyOtpHash("student@edustream.io", otp, "login", hash, "test_secret_key_at_least_32_characters"),
    false
  );
});

test("3. emailService sends OTP email via Gmail SMTP transporter with 5-minute expiry and escaped HTML", async () => {
  const sentPayloads = [];
  const mockTransporter = {
    sendMail: async (payload) => {
      sentPayloads.push(payload);
      return { messageId: "smtp_otp_123" };
    },
  };

  const service = createEmailService({
    fromEmail: "LearnFlow <sender@gmail.com>",
    expiryMinutes: 5,
    transporter: mockTransporter,
  });

  const result = await service.sendOtpEmail({
    to: "ada@learnflow.io",
    name: "<Ada>",
    otp: "123456",
    purpose: "register",
  });

  assert.equal(result.messageId, "smtp_otp_123");
  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0].from, "LearnFlow <sender@gmail.com>");
  assert.equal(sentPayloads[0].to, "ada@learnflow.io");
  assert.equal(sentPayloads[0].subject, "Verify your LearnFlow account");
  assert.ok(sentPayloads[0].html.includes("123456"));
  assert.ok(sentPayloads[0].html.includes("5 minutes"));
  assert.ok(sentPayloads[0].html.includes("&lt;Ada&gt;"));
});

test("4. emailService sends Welcome Email with role-specific dashboard link", async () => {
  const sentPayloads = [];
  const mockTransporter = {
    sendMail: async (payload) => {
      sentPayloads.push(payload);
      return { messageId: "smtp_welcome_456" };
    },
  };

  const service = createEmailService({
    fromEmail: "LearnFlow <sender@gmail.com>",
    clientOrigin: "https://learnflow-web.onrender.com/",
    transporter: mockTransporter,
  });

  await service.sendWelcomeEmail({
    to: "turing@learnflow.io",
    name: "Alan Turing",
    role: "instructor",
  });

  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0].subject, "Welcome to LearnFlow!");
  assert.ok(sentPayloads[0].html.includes("https://learnflow-web.onrender.com/instructor"));
  assert.ok(sentPayloads[0].html.includes("Open Instructor Panel"));
});

test("5. emailService surfaces SMTP errors and handles missing credentials in dev vs prod", async () => {
  const failingTransporter = {
    sendMail: async () => {
      throw new Error("Invalid login: 535-5.7.8 Username and Password not accepted");
    },
  };

  const failingService = createEmailService({ transporter: failingTransporter });
  await assert.rejects(
    () => failingService.sendOtpEmail({ to: "user@test.com", name: "User", otp: "111222", purpose: "login" }),
    /Username and Password not accepted/
  );

  const devNoCredsService = createEmailService({
    gmailUser: "",
    gmailAppPassword: "",
    nodeEnv: "development",
  });
  const devResult = await devNoCredsService.sendOtpEmail({
    to: "user@test.com",
    name: "User",
    otp: "111222",
    purpose: "login",
  });
  assert.equal(devResult.mocked, true);

  const prodNoCredsService = createEmailService({
    gmailUser: "",
    gmailAppPassword: "",
    nodeEnv: "production",
  });
  await assert.rejects(
    () => prodNoCredsService.sendOtpEmail({ to: "user@test.com", name: "User", otp: "111222", purpose: "login" }),
    /GMAIL_USER and GMAIL_APP_PASSWORD must be configured/
  );
});

test("6. emailService sends login alert email and certificate revocation email", async () => {
  const sentPayloads = [];
  const mockTransporter = {
    sendMail: async (payload) => {
      sentPayloads.push(payload);
      return { messageId: `smtp_${sentPayloads.length}` };
    },
  };

  const service = createEmailService({
    fromEmail: "LearnFlow <sender@gmail.com>",
    clientOrigin: "https://learnflow-web.onrender.com/",
    transporter: mockTransporter,
  });

  await service.sendLoginAlertEmail({
    to: "student@learnflow.io",
    name: "Grace Hopper",
    role: "student",
    timestamp: new Date("2026-12-10T10:00:00Z"),
  });

  await service.sendCertificateRevokedEmail({
    to: "student@learnflow.io",
    name: "Grace Hopper",
    courseTitle: "Algorithms 101",
    certificateCode: "EDU-2026-ABCD1234",
    instructorName: "Alan Turing",
    instructorEmail: "turing@learnflow.io",
  });

  assert.equal(sentPayloads.length, 2);
  assert.equal(sentPayloads[0].subject, "Successful sign-in to your LearnFlow account");
  assert.ok(sentPayloads[0].html.includes("Grace Hopper"));
  assert.ok(sentPayloads[0].html.includes("student"));

  assert.equal(sentPayloads[1].subject, "Certificate Notice: Algorithms 101 Removed");
  assert.ok(sentPayloads[1].html.includes("EDU-2026-ABCD1234"));
  assert.ok(sentPayloads[1].html.includes("Alan Turing"));
  assert.ok(sentPayloads[1].html.includes("turing@learnflow.io"));
  assert.ok(sentPayloads[1].text.includes("misunderstanding"));

  await service.sendAdminReportEmail({
    to: "admin@learnflow.io",
    adminName: "Super Admin",
    reporterName: "Grace Hopper",
    reporterEmail: "student@learnflow.io",
    category: "Complaint",
    subject: "Quiz timer issue",
    message: "The quiz submitted early on mobile.",
  });

  assert.equal(sentPayloads.length, 3);
  assert.equal(sentPayloads[2].subject, "[LearnFlow Report] Complaint: Quiz timer issue");
  assert.ok(sentPayloads[2].html.includes("Grace Hopper"));
  assert.ok(sentPayloads[2].html.includes("/admin?tab=reports"));
});

test("7. emailService sends email over Resend HTTPS API when RESEND_API_KEY is configured", async () => {
  const requests = [];
  const mockFetch = async (url, options) => {
    requests.push({ url, options, body: JSON.parse(options.body) });
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: "resend_msg_789" }),
    };
  };

  const service = createEmailService({
    resendApiKey: "re_test_key_123",
    resendFromEmail: "EduStream LMS <onboarding@resend.dev>",
    fetchImpl: mockFetch,
  });

  const result = await service.sendOtpEmail({
    to: "user@learnflow.io",
    name: "Ada",
    otp: "987654",
    purpose: "login",
  });

  assert.equal(result.messageId, "resend_msg_789");
  assert.equal(result.provider, "resend");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "https://api.resend.com/emails");
  assert.equal(requests[0].options.headers.Authorization, "Bearer re_test_key_123");
  assert.equal(requests[0].body.from, "EduStream LMS <onboarding@resend.dev>");
  assert.deepEqual(requests[0].body.to, ["user@learnflow.io"]);
  assert.ok(requests[0].body.html.includes("987654"));
});

test("8. emailService supports Brevo HTTPS API and surfaces Resend errors on Render instead of SMTP timeout", async () => {
  const brevoRequests = [];
  const brevoService = createEmailService({
    brevoApiKey: "xkeysib-test-123",
    brevoFromEmail: "LearnFlow <ohno4765@gmail.com>",
    fetchImpl: async (url, options) => {
      brevoRequests.push({ url, options, body: JSON.parse(options.body) });
      return {
        ok: true,
        status: 201,
        json: async () => ({ messageId: "brevo_msg_001" }),
      };
    },
  });

  const brevoResult = await brevoService.sendOtpEmail({
    to: "student@example.com",
    name: "Student",
    otp: "135790",
    purpose: "login",
  });

  assert.equal(brevoResult.messageId, "brevo_msg_001");
  assert.equal(brevoResult.provider, "brevo");
  assert.equal(brevoRequests[0].url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(brevoRequests[0].options.headers["api-key"], "xkeysib-test-123");
  assert.deepEqual(brevoRequests[0].body.sender, {
    name: "LearnFlow",
    email: "ohno4765@gmail.com",
  });

  const renderResendFailService = createEmailService({
    resendApiKey: "re_test_key",
    isRender: true,
    fetchImpl: async () => ({
      ok: false,
      status: 403,
      json: async () => ({
        message: "You can only send testing emails to your own email address.",
      }),
    }),
  });

  await assert.rejects(
    () =>
      renderResendFailService.sendOtpEmail({
        to: "other@example.com",
        name: "Other",
        otp: "112233",
        purpose: "login",
      }),
    /You can only send testing emails to your own email address/
  );
});
