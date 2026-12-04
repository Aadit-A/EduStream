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
