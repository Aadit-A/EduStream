import React, { useState, useEffect } from "react";

// Renders the 6-digit OTP verification form with resend cooldown timer.
export default function OtpVerificationForm({
  email,
  purpose,
  onVerify,
  onResend,
  onBack,
  initialCooldown = 60,
}) {
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Sanitizes OTP input to at most six numeric digits.
  const handleOtpChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 6);
    setOtp(digitsOnly);
    if (error) setError("");
  };

  // Submits the entered 6-digit OTP code for verification.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setStatusMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setIsSubmitting(true);
    const result = await onVerify(email, otp, purpose);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.message || "Invalid or expired OTP.");
    }
  };

  // Requests a fresh OTP code and restarts the resend cooldown timer.
  const handleResend = async () => {
    if (cooldown > 0 || isResending) return;
    setError("");
    setStatusMessage("");
    setIsResending(true);

    const result = await onResend(email, purpose);
    setIsResending(false);

    if (!result.success) {
      setError(result.message || "Unable to resend OTP.");
      if (result.retryAfterSeconds) {
        setCooldown(result.retryAfterSeconds);
      }
      return;
    }

    setStatusMessage(result.message || "A new verification code has been sent.");
    setCooldown(result.cooldownSeconds || 60);
  };

  const isRegister = purpose === "register";
  const isReset = purpose === "reset";

  return (
    <div className="otp-step">
      <div className="info-banner" role="status">
        <p style={{ margin: 0 }}>
          {isRegister
            ? "We sent a 6-digit verification code to "
            : isReset
            ? "Enter the 6-digit password reset code sent to "
            : "Enter the 6-digit login code sent to "}
          <strong>{email}</strong>. It expires in 5 minutes.
        </p>
      </div>

      <form id="otpForm" noValidate onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="otpCode">6-Digit Verification Code</label>
          <input
            id="otpCode"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className="otp-input"
            value={otp}
            onChange={handleOtpChange}
            aria-invalid={Boolean(error)}
          />
          <p className={`field-error ${error ? "has-error" : ""}`} id="otpError">
            {error}
          </p>
        </div>

        {statusMessage && (
          <div className="success-message" style={{ marginTop: 0, marginBottom: "1rem" }} aria-live="polite">
            <p>{statusMessage}</p>
          </div>
        )}

        <button
          type="submit"
          className="button primary wide-button"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Verifying..." : "Verify & Continue"}
        </button>
      </form>

      <div className="otp-meta-row">
        <button
          type="button"
          className="button secondary"
          onClick={handleResend}
          disabled={cooldown > 0 || isResending}
        >
          {isResending
            ? "Sending..."
            : cooldown > 0
            ? `Resend OTP (${cooldown}s)`
            : "Resend OTP"}
        </button>

        <button type="button" className="button secondary" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}
