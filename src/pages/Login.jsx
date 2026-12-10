import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import {
  requestPasswordReset,
  verifyResetOtp,
  resetPassword,
} from "../services/auth.js";
import OtpVerificationForm from "../components/OtpVerificationForm.jsx";
import BlurText from "../components/BlurText.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";
import SilkBackground from "../components/SilkBackground.jsx";

// Renders login, two-step login OTP verification, and password reset flows.
export default function Login() {
  const { login, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  // mode: "login" | "login_otp" | "forgot_email" | "forgot_otp" | "forgot_new_password"
  const [mode, setMode] = useState("login");

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({
    email: "",
    password: "",
  });

  const [otpChallenge, setOtpChallenge] = useState(null);
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetForm, setResetForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [resetError, setResetError] = useState("");
  const [loginBanner, setLoginBanner] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validates login email format and password presence before submission.
  const validateLoginForm = (email, password) => {
    let isValid = true;
    const newErrors = { email: "", password: "" };

    if (!email.trim()) {
      newErrors.email = "Email is required.";
      isValid = false;
    }

    if (!password) {
      newErrors.password = "Password is required.";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Updates controlled login form fields and clears matching validation errors.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  // Navigates the authenticated user to their role-appropriate destination.
  const redirectByRole = (role) => {
    if (role === "admin") {
      navigate("/admin");
    } else if (role === "instructor") {
      navigate("/instructor");
    } else {
      navigate("/");
    }
  };

  // Submits login credentials and transitions to OTP verification when required.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoginBanner("");

    const email = formData.email;
    const password = formData.password;

    if (!validateLoginForm(email, password)) return;

    setIsSubmitting(true);
    const result = await login(email, password);
    setIsSubmitting(false);

    if (!result.success) {
      setErrors({
        email: result.message,
        password: "",
      });
      return;
    }

    if (result.requiresOtp) {
      setOtpChallenge({
        email: result.email,
        purpose: result.purpose || "login",
      });
      setMode("login_otp");
      return;
    }

    redirectByRole(result.user?.role);
  };

  // Verifies the login OTP code and redirects the signed-in user.
  const handleVerifyLoginOtp = async (email, otp, purpose) => {
    const result = await verifyOtp(email, otp, purpose);
    if (result.success && result.user) {
      setFormData({ email: "", password: "" });
      redirectByRole(result.user.role);
    }
    return result;
  };

  // Requests a password-reset OTP for the submitted email address.
  const handleForgotEmailSubmit = async (e) => {
    e.preventDefault();
    setResetError("");

    if (!resetEmail.trim()) {
      setResetError("Please enter your registered email address.");
      return;
    }

    setIsSubmitting(true);
    const result = await requestPasswordReset(resetEmail);
    setIsSubmitting(false);

    if (!result.success) {
      setResetError(result.message);
      return;
    }

    setResetEmail(result.email);
    setMode("forgot_otp");
  };

  // Verifies the password-reset OTP and transitions to setting a new password.
  const handleVerifyResetOtp = async (email, otp) => {
    const result = await verifyResetOtp(email, otp);
    if (result.success && result.resetToken) {
      setResetToken(result.resetToken);
      setResetForm({ newPassword: "", confirmPassword: "" });
      setResetError("");
      setMode("forgot_new_password");
    }
    return result;
  };

  // Validates and submits the new password after reset OTP verification.
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setResetError("");

    if (!resetForm.newPassword || resetForm.newPassword.length < 6) {
      setResetError("New password must be at least 6 characters long.");
      return;
    }

    if (resetForm.newPassword !== resetForm.confirmPassword) {
      setResetError("New password and confirm password do not match.");
      return;
    }

    setIsSubmitting(true);
    const result = await resetPassword(
      resetToken,
      resetForm.newPassword,
      resetForm.confirmPassword
    );
    setIsSubmitting(false);

    if (!result.success) {
      setResetError(result.message);
      return;
    }

    setResetToken("");
    setResetForm({ newPassword: "", confirmPassword: "" });
    setFormData({ email: resetEmail, password: "" });
    setLoginBanner(result.message);
    setMode("login");
  };

  const eyebrowText =
    mode === "login_otp"
      ? "Two-step verification"
      : mode.startsWith("forgot")
      ? "Password recovery"
      : "Access your account";

  const headingText =
    mode === "login_otp"
      ? "Enter Login OTP"
      : mode === "forgot_email"
      ? "Forgot Password"
      : mode === "forgot_otp"
      ? "Verify Reset OTP"
      : mode === "forgot_new_password"
      ? "Set New Password"
      : "Login";

  return (
    <main className="page-shell auth-split-shell">
      <div className="auth-split-grid">
        <aside className="auth-silk-panel" aria-label="LearnFlow Archive Overview">
          <SilkBackground speed={1.15} baseColor="#111626" silkColor="#244BFF" highlightColor="#7CA2FF" />
          <div className="auth-silk-content">
            <div className="pulse-beacon-pill is-dark" style={{ marginBottom: "1rem" }}>
              <span className="pulse-beacon-ring" aria-hidden="true" />
              <span>ENCRYPTED AUTH STUDIO</span>
            </div>
            <h2 className="auth-silk-heading">
              Return to your studio of structured knowledge.
            </h2>
            <p className="auth-silk-copy">
              Pick up right where you left off — study curated course modules, stream HD
              lessons, test yourself on timed MCQ quizzes, and earn verified certificates.
            </p>
            <ul className="auth-silk-points">
              <li>Two-step OTP security &amp; password recovery</li>
              <li>Interactive 3D archive &amp; progress tracking</li>
              <li>Verified completion certificates</li>
            </ul>
          </div>
        </aside>

        <SpotlightCard
          as="section"
          theme="light"
          spotlightColor="#1F3FB0"
          intensity={0.08}
          borderGlow={0.5}
          className="form-card auth-split-card"
        >
        <p className="eyebrow">{eyebrowText}</p>
        <BlurText as="h1" text={headingText} />

        {loginBanner && mode === "login" && (
          <div className="success-message" style={{ marginTop: 0, marginBottom: "1.25rem" }} role="status">
            <p>{loginBanner}</p>
          </div>
        )}

        {mode === "login_otp" && otpChallenge && (
          <OtpVerificationForm
            email={otpChallenge.email}
            purpose={otpChallenge.purpose}
            onVerify={handleVerifyLoginOtp}
            onResend={resendOtp}
            onBack={() => {
              setOtpChallenge(null);
              setMode("login");
            }}
          />
        )}

        {mode === "forgot_email" && (
          <form onSubmit={handleForgotEmailSubmit} noValidate>
            <div className="info-banner" role="status">
              <p style={{ margin: 0 }}>
                Enter your registered email address and we will send you a 6-digit OTP to reset your password.
              </p>
            </div>
            <div className="field-group">
              <label htmlFor="resetEmailInput">Registered Email</label>
              <input
                id="resetEmailInput"
                type="email"
                placeholder="you@example.com"
                value={resetEmail}
                onChange={(e) => {
                  setResetEmail(e.target.value);
                  if (resetError) setResetError("");
                }}
                aria-invalid={Boolean(resetError)}
              />
              <p className={`field-error ${resetError ? "has-error" : ""}`}>
                {resetError}
              </p>
            </div>
            <div className="actions" style={{ marginTop: "0.75rem" }}>
              <button type="submit" className="button primary wide-button" disabled={isSubmitting}>
                {isSubmitting ? "Sending OTP..." : "Send Reset OTP"}
              </button>
              <button
                type="button"
                className="button secondary wide-button"
                onClick={() => {
                  setResetError("");
                  setMode("login");
                }}
              >
                Back to Login
              </button>
            </div>
          </form>
        )}

        {mode === "forgot_otp" && (
          <OtpVerificationForm
            email={resetEmail}
            purpose="reset"
            onVerify={handleVerifyResetOtp}
            onResend={resendOtp}
            onBack={() => setMode("forgot_email")}
          />
        )}

        {mode === "forgot_new_password" && (
          <form onSubmit={handleResetPasswordSubmit} noValidate>
            <div className="info-banner" role="status">
              <p style={{ margin: 0 }}>
                OTP verified for <strong>{resetEmail}</strong>. Enter your new password below.
              </p>
            </div>
            <div className="field-group">
              <label htmlFor="newPasswordInput">New Password</label>
              <input
                id="newPasswordInput"
                type="password"
                placeholder="Minimum 6 characters"
                value={resetForm.newPassword}
                onChange={(e) => {
                  setResetForm((prev) => ({ ...prev, newPassword: e.target.value }));
                  if (resetError) setResetError("");
                }}
              />
            </div>
            <div className="field-group">
              <label htmlFor="confirmPasswordInput">Confirm New Password</label>
              <input
                id="confirmPasswordInput"
                type="password"
                placeholder="Re-enter new password"
                value={resetForm.confirmPassword}
                onChange={(e) => {
                  setResetForm((prev) => ({ ...prev, confirmPassword: e.target.value }));
                  if (resetError) setResetError("");
                }}
                aria-invalid={Boolean(resetError)}
              />
              <p className={`field-error ${resetError ? "has-error" : ""}`}>
                {resetError}
              </p>
            </div>
            <div className="actions" style={{ marginTop: "0.75rem" }}>
              <button type="submit" className="button primary wide-button" disabled={isSubmitting}>
                {isSubmitting ? "Updating Password..." : "Reset Password"}
              </button>
              <button
                type="button"
                className="button secondary wide-button"
                onClick={() => {
                  setResetToken("");
                  setResetError("");
                  setMode("login");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {mode === "login" && (
          <form id="loginForm" noValidate onSubmit={handleSubmit}>
            <div className="field-group">
              <label htmlFor="loginEmail">Email</label>
              <input
                id="loginEmail"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                aria-invalid={Boolean(errors.email)}
              />
              <p
                className={`field-error ${errors.email ? "has-error" : ""}`}
                id="loginEmailError"
              >
                {errors.email}
              </p>
            </div>

            <div className="field-group">
              <label htmlFor="loginPassword">Password</label>
              <input
                id="loginPassword"
                name="password"
                type="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
                aria-invalid={Boolean(errors.password)}
              />
              <p
                className={`field-error ${errors.password ? "has-error" : ""}`}
                id="loginPasswordError"
              >
                {errors.password}
              </p>
            </div>

            <div style={{ textAlign: "right", marginBottom: "1rem", marginTop: "-0.5rem" }}>
              <button
                type="button"
                className="forgot-password-link"
                onClick={() => {
                  setResetEmail(formData.email);
                  setResetError("");
                  setLoginBanner("");
                  setMode("forgot_email");
                }}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              className="button primary wide-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Sending OTP..." : "Login"}
            </button>
          </form>
        )}

        <p style={{ marginTop: "1.5rem", textAlign: "center", fontSize: "0.9rem", color: "var(--text-soft)" }}>
          Don't have an account?{" "}
          <Link to="/register" style={{ color: "var(--black)", fontWeight: 600 }}>
            Register here
          </Link>
        </p>
        </SpotlightCard>
      </div>
    </main>
  );
}
