const crypto = require("crypto");
const { JWT_SECRET } = require("../config/env");

/**
 * Generates a cryptographically random 6-digit numeric OTP string.
 */
function generateOtpCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Computes an HMAC-SHA256 digest binding the OTP to the normalized email and purpose.
 */
function hashOtp(email, otp, purpose, secret = JWT_SECRET) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedPurpose = String(purpose || "").trim().toLowerCase();
  const payload = `${normalizedEmail}:${normalizedPurpose}:${String(otp || "").trim()}`;
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Constant-time verification of a candidate OTP against a stored HMAC-SHA256 hash.
 */
function verifyOtpHash(email, otp, purpose, storedHash, secret = JWT_SECRET) {
  if (!storedHash || typeof storedHash !== "string") {
    return false;
  }

  const candidateHash = hashOtp(email, otp, purpose, secret);
  const candidateBuf = Buffer.from(candidateHash, "hex");
  const storedBuf = Buffer.from(storedHash, "hex");

  if (candidateBuf.length === 0 || candidateBuf.length !== storedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

module.exports = {
  generateOtpCode,
  hashOtp,
  verifyOtpHash,
};
