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

test("3. emailService sends OTP email via Resend HTTPS API with 5-minute expiry and escaped HTML", async () => {
  const sentPayloads = [];
  const mockFetch = async (url, options) => {
    sentPayloads.push({ url, options, body: JSON.parse(options.body) });
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: "resend_otp_123" }),
    };
  };

  const service = createEmailService({
    resendApiKey: "re_test_123",
    fromEmail: "LearnFlow <onboarding@resend.dev>",
    expiryMinutes: 5,
    fetchImpl: mockFetch,
  });

  const result = await service.sendOtpEmail({
    to: "ada@learnflow.io",
    name: "<Ada>",
    otp: "123456",
    purpose: "register",
  });

  assert.equal(result.messageId, "resend_otp_123");
  assert.equal(result.provider, "resend");
  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0].url, "https://api.resend.com/emails");
  assert.equal(sentPayloads[0].options.headers.Authorization, "Bearer re_test_123");
  assert.equal(sentPayloads[0].body.from, "LearnFlow <onboarding@resend.dev>");
  assert.deepEqual(sentPayloads[0].body.to, ["ada@learnflow.io"]);
  assert.equal(sentPayloads[0].body.subject, "Verify your LearnFlow account");
  assert.ok(sentPayloads[0].body.html.includes("123456"));
  assert.ok(sentPayloads[0].body.html.includes("5 minutes"));
  assert.ok(sentPayloads[0].body.html.includes("&lt;Ada&gt;"));
});

test("4. emailService sends Welcome Email with role-specific dashboard link", async () => {
  const sentPayloads = [];
  const mockFetch = async (_url, options) => {
    sentPayloads.push(JSON.parse(options.body));
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: "resend_welcome_456" }),
    };
  };

  const service = createEmailService({
    resendApiKey: "re_test_123",
    fromEmail: "LearnFlow <onboarding@resend.dev>",
    clientOrigin: "https://learnflow-web.onrender.com/",
    fetchImpl: mockFetch,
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

test("5. emailService surfaces Resend errors and handles missing credentials in dev vs prod", async () => {
  const failingService = createEmailService({
    resendApiKey: "re_bad_key",
    fetchImpl: async () => ({
      ok: false,
      status: 401,
      json: async () => ({ message: "API key is invalid" }),
    }),
  });
  await assert.rejects(
    () => failingService.sendOtpEmail({ to: "user@test.com", name: "User", otp: "111222", purpose: "login" }),
    /API key is invalid/
  );

  const devNoCredsService = createEmailService({
    resendApiKey: "",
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
    resendApiKey: "",
    nodeEnv: "production",
  });
  await assert.rejects(
    () => prodNoCredsService.sendOtpEmail({ to: "user@test.com", name: "User", otp: "111222", purpose: "login" }),
    /RESEND_API_KEY must be configured/
  );
});

test("6. emailService sends login alert, certificate revocation, and admin report emails", async () => {
  const sentPayloads = [];
  const mockFetch = async (_url, options) => {
    sentPayloads.push(JSON.parse(options.body));
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: `resend_${sentPayloads.length}` }),
    };
  };

  const service = createEmailService({
    resendApiKey: "re_test_123",
    fromEmail: "LearnFlow <onboarding@resend.dev>",
    clientOrigin: "https://learnflow-web.onrender.com/",
    fetchImpl: mockFetch,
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
