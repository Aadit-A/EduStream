const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
    },
    otpHash: {
      type: String,
      required: [true, "OTP hash is required"],
    },
    purpose: {
      type: String,
      enum: ["register", "login", "reset"],
      required: [true, "OTP purpose is required"],
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    pendingRegistration: {
      name: { type: String, trim: true },
      passwordHash: { type: String },
      role: { type: String, enum: ["student", "instructor"] },
    },
  },
  {
    timestamps: true,
  }
);

// Automatically remove expired OTP documents from MongoDB
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Keep at most one active OTP per (email, purpose)
otpSchema.index({ email: 1, purpose: 1 }, { unique: true });

module.exports = mongoose.model("Otp", otpSchema);
