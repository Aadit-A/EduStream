import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import OtpVerificationForm from "../components/OtpVerificationForm.jsx";

export default function Register() {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "",
  });

  const [errors, setErrors] = useState({
    name: "",
    email: "",
    password: "",
    role: "",
  });

  const [otpChallenge, setOtpChallenge] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateEmailFormat = (emailValue) => {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailPattern.test(emailValue);
  };

  const validateRegistrationForm = (data) => {
    let isValid = true;
    const newErrors = { name: "", email: "", password: "", role: "" };

    if (!data.name.trim()) {
      newErrors.name = "Name is required.";
      isValid = false;
    }

    if (!data.email.trim()) {
      newErrors.email = "Email is required.";
      isValid = false;
    } else if (!validateEmailFormat(data.email.trim())) {
      newErrors.email = "Please enter a valid email.";
      isValid = false;
    }

    if (!data.password || data.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters.";
      isValid = false;
    }

    if (!data.role) {
      newErrors.role = "Please select a role.";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const isValid = validateRegistrationForm(formData);
    if (!isValid) return;

    setIsSubmitting(true);
    const result = await register(formData);
    setIsSubmitting(false);

    if (!result.success) {
      setErrors((prev) => ({ ...prev, email: result.message }));
      return;
    }

    if (result.requiresOtp) {
      setOtpChallenge({
        email: result.email,
        purpose: result.purpose || "register",
      });
    }
  };

  const handleVerifyOtp = async (email, otp, purpose) => {
    const result = await verifyOtp(email, otp, purpose);
    if (result.success && result.user) {
      if (result.user.role === "admin") {
        navigate("/admin");
      } else if (result.user.role === "instructor") {
        navigate("/instructor");
      } else {
        navigate("/");
      }
    }
    return result;
  };

  return (
    <main className="page-shell">
      <section className="form-card">
        <p className="eyebrow">
          {otpChallenge ? "Email verification" : "Create an account"}
        </p>
        <h1>{otpChallenge ? "Verify Your Email" : "Register"}</h1>

        {otpChallenge ? (
          <OtpVerificationForm
            email={otpChallenge.email}
            purpose={otpChallenge.purpose}
            onVerify={handleVerifyOtp}
            onResend={resendOtp}
            onBack={() => setOtpChallenge(null)}
          />
        ) : (
          <form id="registerForm" noValidate onSubmit={handleSubmit}>
            <div className="field-group">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Full name"
                value={formData.name}
                onChange={handleChange}
                aria-invalid={Boolean(errors.name)}
              />
              <p className={`field-error ${errors.name ? "has-error" : ""}`} id="nameError">
                {errors.name}
              </p>
            </div>

            <div className="field-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                aria-invalid={Boolean(errors.email)}
              />
              <p className={`field-error ${errors.email ? "has-error" : ""}`} id="emailError">
                {errors.email}
              </p>
            </div>

            <div className="field-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Password (min. 6 characters)"
                value={formData.password}
                onChange={handleChange}
                aria-invalid={Boolean(errors.password)}
              />
              <p className={`field-error ${errors.password ? "has-error" : ""}`} id="passwordError">
                {errors.password}
              </p>
            </div>

            <div className="field-group">
              <label htmlFor="role">Role</label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                aria-invalid={Boolean(errors.role)}
              >
                <option value="">Select a role</option>
                <option value="instructor">Instructor</option>
                <option value="student">Student</option>
              </select>
              <p className={`field-error ${errors.role ? "has-error" : ""}`} id="roleError">
                {errors.role}
              </p>
            </div>

            <button
              type="submit"
              className="button primary wide-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Sending OTP..." : "Register"}
            </button>
          </form>
        )}

        <p style={{ marginTop: "1.5rem", textAlign: "center", fontSize: "0.9rem", color: "var(--text-soft)" }}>
          Already have an account?{" "}
          <Link to="/login" style={{ color: "var(--black)", fontWeight: 600 }}>
            Login here
          </Link>
        </p>
      </section>
    </main>
  );
}
