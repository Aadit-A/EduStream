const express = require("express");
const router = express.Router();
const {
  register,
  login,
  verifyOtp,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  getMe,
} = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");

// POST /auth/register — register new user and send verification OTP
router.post("/register", register);

// POST /auth/login — authenticate credentials and send login OTP
router.post("/login", login);

// POST /auth/verify-otp — verify 6-digit OTP and issue JWT
router.post("/verify-otp", verifyOtp);

// POST /auth/resend-otp — resend OTP with cooldown protection
router.post("/resend-otp", resendOtp);

// POST /auth/forgot-password — send password reset OTP to registered email
router.post("/forgot-password", forgotPassword);

// POST /auth/verify-reset-otp — verify reset OTP and issue short-lived resetToken
router.post("/verify-reset-otp", verifyResetOtp);

// POST /auth/reset-password — update password with verified resetToken
router.post("/reset-password", resetPassword);

// GET /auth/me — get authenticated user profile
router.get("/me", authenticate, getMe);

module.exports = router;
