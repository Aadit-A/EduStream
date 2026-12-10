const dns = require("dns");
// Force Node to use Google Public DNS for SRV resolution
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const path = require("path");
const dotenv = require("dotenv");

// Load .env relative to server root
dotenv.config({ path: path.resolve(__dirname, "../.env") });

function cleanEnv(value, fallback = "") {
  if (value === undefined || value === null) return fallback;
  const trimmed = String(value).trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const PORT = parseInt(process.env.PORT, 10) || 3001;
const MONGO_URI = cleanEnv(process.env.MONGO_URI, "");
const NODE_ENV = cleanEnv(process.env.NODE_ENV, "development");
const CLIENT_ORIGIN =
  cleanEnv(process.env.CLIENT_ORIGIN) ||
  cleanEnv(process.env.RENDER_EXTERNAL_URL) ||
  "http://localhost:5173";
const JWT_SECRET = cleanEnv(
  process.env.JWT_SECRET,
  "edustream_jwt_secret_key_2026_super_secure_key_at_least_32_characters"
);
const JWT_EXPIRES_IN = cleanEnv(process.env.JWT_EXPIRES_IN, "7d");
const GMAIL_USER = cleanEnv(process.env.GMAIL_USER, "");
const GMAIL_APP_PASSWORD = cleanEnv(process.env.GMAIL_APP_PASSWORD, "");
const EMAIL_FROM =
  cleanEnv(process.env.EMAIL_FROM) || (GMAIL_USER ? `LearnFlow <${GMAIL_USER}>` : "");
const SMTP_HOST = cleanEnv(process.env.SMTP_HOST, "smtp.gmail.com");
const SMTP_PORT = parseInt(process.env.SMTP_PORT, 10) || 465;
const SMTP_SECURE = process.env.SMTP_SECURE
  ? process.env.SMTP_SECURE === "true"
  : SMTP_PORT === 465;
const RESEND_API_KEY = cleanEnv(process.env.RESEND_API_KEY, "");
const RESEND_FROM_EMAIL =
  cleanEnv(process.env.RESEND_FROM_EMAIL) || EMAIL_FROM || "LearnFlow <onboarding@resend.dev>";
const BREVO_API_KEY = cleanEnv(process.env.BREVO_API_KEY, "");
const BREVO_FROM_EMAIL =
  cleanEnv(process.env.BREVO_FROM_EMAIL) || EMAIL_FROM || (GMAIL_USER ? `LearnFlow <${GMAIL_USER}>` : "");
const OTP_EXPIRY_MINUTES = parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 5;
const OTP_RESEND_COOLDOWN_SECONDS = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 10) || 60;
const OTP_MAX_ATTEMPTS = parseInt(process.env.OTP_MAX_ATTEMPTS, 10) || 5;
const VIDEO_STORAGE_MODE = process.env.VIDEO_STORAGE_MODE === "local" ? "local" : "gridfs";
const MAX_VIDEO_SIZE_MB = parseInt(process.env.MAX_VIDEO_SIZE_MB, 10) || 50;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

// Defensive check: warn developer early if MONGO_URI is missing
if (!MONGO_URI) {
  console.warn("[WARN] MONGO_URI is not set in server/.env. Please provide a valid MongoDB connection string.");
}

module.exports = {
  PORT,
  MONGO_URI,
  NODE_ENV,
  CLIENT_ORIGIN,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  GMAIL_USER,
  GMAIL_APP_PASSWORD,
  EMAIL_FROM,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  RESEND_API_KEY,
  RESEND_FROM_EMAIL,
  BREVO_API_KEY,
  BREVO_FROM_EMAIL,
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
  VIDEO_STORAGE_MODE,
  MAX_VIDEO_SIZE_MB,
  GEMINI_API_KEY,
  GEMINI_MODEL,
};
