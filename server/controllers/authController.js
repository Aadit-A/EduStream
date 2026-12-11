const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Otp = require("../models/Otp");
const appEvents = require("../events/appEvents");
const { generateToken, verifyToken, sanitizeUser } = require("../utils/jwt");
const { generateOtpCode, hashOtp, verifyOtpHash } = require("../utils/otp");
const {
  sendOtpEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendLoginAlertEmail,
} = require("../services/emailService");
const {
  JWT_SECRET,
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
} = require("../config/env");

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const OTP_PATTERN = /^\d{6}$/;
const ROLES = ["student", "instructor"];
const OTP_PURPOSES = ["register", "login", "reset"];

/**
 * Generates, hashes, stores, and emails a 6-digit OTP challenge.
 */
async function issueOtpChallenge({ email, name, purpose, pendingRegistration }) {
  const otp = generateOtpCode();
  const otpHash = hashOtp(email, otp, purpose);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

  const updateFields = {
    email,
    otpHash,
    purpose,
    attempts: 0,
    lastSentAt: now,
    expiresAt,
  };

  if (pendingRegistration) {
    updateFields.pendingRegistration = pendingRegistration;
  }

  await Otp.findOneAndUpdate(
    { email, purpose },
    updateFields,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await sendOtpEmail({ to: email, name, otp, purpose });
  appEvents.emit("user:otp_sent", { email, purpose });
}

/**
 * Initiate registration: validate input, store pending registration in Otp, and send OTP.
 * The User document is NOT created in MongoDB until OTP is verified.
 * POST /auth/register
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ message: "Name is required and must be at least 2 characters long." });
    }

    if (!email || typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required." });
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ message: "Password is required and must be at least 6 characters long." });
    }

    const assignedRole = role || "student";
    if (!ROLES.includes(assignedRole)) {
      return res.status(400).json({ message: "Role must be either student or instructor." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const trimmedName = name.trim();
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    await issueOtpChallenge({
      email: normalizedEmail,
      name: trimmedName,
      purpose: "register",
      pendingRegistration: {
        name: trimmedName,
        passwordHash,
        role: assignedRole,
      },
    });

    return res.status(200).json({
      requiresOtp: true,
      purpose: "register",
      email: normalizedEmail,
      message: "Verification OTP sent to your email.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Validate user credentials and send login OTP
 * POST /auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || typeof email !== "string" || !password || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    await issueOtpChallenge({
      email: normalizedEmail,
      name: user.name,
      purpose: "login",
    });

    return res.json({
      requiresOtp: true,
      purpose: "login",
      email: normalizedEmail,
      message: "Verification OTP sent to your email.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Verify 6-digit OTP for registration or login, delete OTP, and issue JWT.
 * For registration, creates the User record in MongoDB only after OTP succeeds.
 * POST /auth/verify-otp
 */
const verifyOtp = async (req, res, next) => {
  try {
    const { email, otp, purpose } = req.body;

    if (!email || typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required." });
    }

    const normalizedOtp = String(otp || "").trim();
    if (!OTP_PATTERN.test(normalizedOtp)) {
      return res.status(400).json({ message: "Please enter a valid 6-digit OTP code." });
    }

    if (!OTP_PURPOSES.includes(purpose)) {
      return res.status(400).json({ message: "Invalid OTP verification purpose." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const otpDoc = await Otp.findOne({ email: normalizedEmail, purpose });

    if (!otpDoc || otpDoc.expiresAt < new Date()) {
      if (otpDoc) {
        await Otp.deleteMany({ email: normalizedEmail, purpose });
      }
      return res.status(400).json({ message: "OTP has expired or was not found. Please request a new code." });
    }

    if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
      await Otp.deleteMany({ email: normalizedEmail, purpose });
      return res.status(429).json({ message: "Too many failed OTP attempts. Please request a new code." });
    }

    const isValid = verifyOtpHash(normalizedEmail, normalizedOtp, purpose, otpDoc.otpHash);
    if (!isValid) {
      otpDoc.attempts += 1;
      if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
        await Otp.deleteMany({ email: normalizedEmail, purpose });
        return res.status(429).json({ message: "Too many failed OTP attempts. Please request a new code." });
      }
      await otpDoc.save();
      const remaining = OTP_MAX_ATTEMPTS - otpDoc.attempts;
      return res.status(400).json({
        message: `Invalid OTP code. ${remaining} attempt(s) remaining.`,
      });
    }

    let user;
    let welcomeEmailSent = false;
    let loginEmailSent = false;

    if (purpose === "register") {
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        await Otp.deleteMany({ email: normalizedEmail, purpose });
        return res.status(409).json({ message: "An account with this email already exists." });
      }

      if (!otpDoc.pendingRegistration?.passwordHash || !otpDoc.pendingRegistration?.name) {
        await Otp.deleteMany({ email: normalizedEmail, purpose });
        return res.status(400).json({ message: "Registration session expired. Please register again." });
      }

      user = new User({
        name: otpDoc.pendingRegistration.name,
        email: normalizedEmail,
        password: otpDoc.pendingRegistration.passwordHash,
        role: otpDoc.pendingRegistration.role || "student",
        isVerified: true,
      });
      user.$locals.skipPasswordHash = true;
      await user.save();

      // Delete stored OTP immediately after verification
      await Otp.deleteMany({ email: normalizedEmail, purpose });

      appEvents.emit("user:registered", user);
      appEvents.emit("user:verified", user);

      try {
        await sendWelcomeEmail({
          to: user.email,
          name: user.name,
          role: user.role,
        });
        welcomeEmailSent = true;
      } catch (emailErr) {
        console.error(`[EMAIL ERROR] Failed to send welcome email to ${user.email}:`, emailErr.message);
      }
    } else {
      user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        await Otp.deleteMany({ email: normalizedEmail, purpose });
        return res.status(404).json({ message: "User not found." });
      }

      // Delete stored OTP immediately after successful login verification
      await Otp.deleteMany({ email: normalizedEmail, purpose });

      if (user.isVerified === false) {
        user.isVerified = true;
        await user.save();
      }

      appEvents.emit("user:logged_in", user);

      try {
        await sendLoginAlertEmail({
          to: user.email,
          name: user.name,
          role: user.role,
          timestamp: new Date(),
        });
        loginEmailSent = true;
      } catch (emailErr) {
        console.error(`[EMAIL ERROR] Failed to send login alert email to ${user.email}:`, emailErr.message);
      }
    }

    const safeUser = sanitizeUser(user);
    const token = generateToken(user);

    return res.status(purpose === "register" ? 201 : 200).json({
      user: safeUser,
      token,
      id: safeUser.id,
      name: safeUser.name,
      email: safeUser.email,
      role: safeUser.role,
      welcomeEmailSent,
      loginEmailSent,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    return next(error);
  }
};

/**
 * Resend OTP with cooldown protection
 * POST /auth/resend-otp
 */
const resendOtp = async (req, res, next) => {
  try {
    const { email, purpose } = req.body;

    if (!email || typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required." });
    }

    if (!OTP_PURPOSES.includes(purpose)) {
      return res.status(400).json({ message: "Invalid OTP verification purpose." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingOtp = await Otp.findOne({ email: normalizedEmail, purpose });

    let targetName;
    if (purpose === "register") {
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        return res.status(400).json({ message: "This account is already registered. Please log in." });
      }
      if (!existingOtp?.pendingRegistration?.name) {
        return res.status(404).json({ message: "No pending registration found. Please register again." });
      }
      targetName = existingOtp.pendingRegistration.name;
    } else {
      const user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        return res.status(404).json({ message: "No account found for this email." });
      }
      targetName = user.name;
    }

    if (existingOtp?.lastSentAt) {
      const elapsedSeconds = Math.floor((Date.now() - existingOtp.lastSentAt.getTime()) / 1000);
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        return res.status(429).json({
          message: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
          retryAfterSeconds,
        });
      }
    }

    await issueOtpChallenge({
      email: normalizedEmail,
      name: targetName,
      purpose,
    });

    return res.json({
      message: "A new OTP has been sent to your email.",
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Get current authenticated user profile
 * GET /auth/me
 */
const getMe = async (req, res, next) => {
  try {
    const userId = req.user?.sub || req.user?.id;
    const user = await User.findById(userId).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.json({
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Step 1 of Forgot Password: send 6-digit reset OTP to registered email
 * POST /auth/forgot-password
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: "No account found with this email address." });
    }

    await issueOtpChallenge({
      email: normalizedEmail,
      name: user.name,
      purpose: "reset",
    });

    return res.json({
      requiresOtp: true,
      purpose: "reset",
      email: normalizedEmail,
      message: "Password reset OTP sent to your email.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Step 2 of Forgot Password: verify reset OTP and return short-lived resetToken
 * POST /auth/verify-reset-otp
 */
const verifyResetOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required." });
    }

    const normalizedOtp = String(otp || "").trim();
    if (!OTP_PATTERN.test(normalizedOtp)) {
      return res.status(400).json({ message: "Please enter a valid 6-digit OTP code." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: "No account found with this email address." });
    }

    const otpDoc = await Otp.findOne({ email: normalizedEmail, purpose: "reset" });
    if (!otpDoc || otpDoc.expiresAt < new Date()) {
      if (otpDoc) {
        await Otp.deleteMany({ email: normalizedEmail, purpose: "reset" });
      }
      return res.status(400).json({ message: "OTP has expired or was not found. Please request a new code." });
    }

    if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
      await Otp.deleteMany({ email: normalizedEmail, purpose: "reset" });
      return res.status(429).json({ message: "Too many failed OTP attempts. Please request a new code." });
    }

    const isValid = verifyOtpHash(normalizedEmail, normalizedOtp, "reset", otpDoc.otpHash);
    if (!isValid) {
      otpDoc.attempts += 1;
      if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
        await Otp.deleteMany({ email: normalizedEmail, purpose: "reset" });
        return res.status(429).json({ message: "Too many failed OTP attempts. Please request a new code." });
      }
      await otpDoc.save();
      const remaining = OTP_MAX_ATTEMPTS - otpDoc.attempts;
      return res.status(400).json({
        message: `Invalid OTP code. ${remaining} attempt(s) remaining.`,
      });
    }

    await Otp.deleteMany({ email: normalizedEmail, purpose: "reset" });

    const jwt = require("jsonwebtoken");
    const resetToken = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        purpose: "password_reset",
      },
      JWT_SECRET,
      { expiresIn: "10m" }
    );

    return res.json({
      verified: true,
      resetToken,
      email: normalizedEmail,
      message: "OTP verified. You may now set your new password.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Step 3 of Forgot Password: set new password using verified resetToken and send confirmation email
 * POST /auth/reset-password
 */
const resetPassword = async (req, res, next) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body;

    if (!resetToken || typeof resetToken !== "string") {
      return res.status(401).json({ message: "Password reset verification is required." });
    }

    let claims;
    try {
      claims = verifyToken(resetToken);
    } catch {
      return res.status(401).json({ message: "Reset session expired. Please verify OTP again." });
    }

    if (!claims || claims.purpose !== "password_reset" || !claims.sub) {
      return res.status(401).json({ message: "Invalid password reset token." });
    }

    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters long." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "New password and confirm password do not match." });
    }

    const user = await User.findById(claims.sub);
    if (!user) {
      return res.status(404).json({ message: "User account not found." });
    }

    const isSamePassword = await user.comparePassword(newPassword);
    if (isSamePassword) {
      return res.status(400).json({ message: "Password already in use" });
    }

    user.password = newPassword;
    await user.save();

    await Otp.deleteMany({ email: user.email, purpose: "reset" });
    appEvents.emit("user:password_reset", user);

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
      });
    } catch (emailErr) {
      console.error(`[EMAIL ERROR] Failed to send password reset confirmation to ${user.email}:`, emailErr.message);
    }

    return res.json({
      message: "Password reset successful. You can now log in with your new password.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  verifyOtp,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  getMe,
};
