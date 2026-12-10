import React, { useState, useEffect } from "react";
import { apiPost } from "../api/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const REPORT_CATEGORIES = [
  "Complaint",
  "Course Issue",
  "Certificate Issue",
  "Technical Bug",
  "General Inquiry",
];

// Renders the contact and bug report submission form page.
export default function Contact() {
  const { currentUser } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    category: "Complaint",
    subject: "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "", reportId: "" });

  useEffect(() => {
    if (currentUser) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || currentUser.name || "",
        email: prev.email || currentUser.email || "",
      }));
    }
  }, [currentUser]);

  // Updates controlled contact form fields and clears prior submission alerts.
  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (feedback.text) {
      setFeedback({ type: "", text: "", reportId: "" });
    }
  };

  // Submits a support or issue report message to the backend.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.name.trim().length < 2) {
      setFeedback({ type: "error", text: "Please enter your name (at least 2 characters).", reportId: "" });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setFeedback({ type: "error", text: "Please enter a valid email address.", reportId: "" });
      return;
    }
    if (form.subject.trim().length < 3) {
      setFeedback({ type: "error", text: "Please enter a subject (at least 3 characters).", reportId: "" });
      return;
    }
    if (form.message.trim().length < 10) {
      setFeedback({ type: "error", text: "Please describe your issue or complaint (at least 10 characters).", reportId: "" });
      return;
    }

    setIsSubmitting(true);
    const res = await apiPost("/contact-reports", {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      category: form.category,
      subject: form.subject.trim(),
      message: form.message.trim(),
    });
    setIsSubmitting(false);

    if (!res || !res.report) {
      setFeedback({
        type: "error",
        text: res?.message || "Failed to send your report. Please try again.",
        reportId: "",
      });
      return;
    }

    setForm((prev) => ({
      ...prev,
      category: "Complaint",
      subject: "",
      message: "",
    }));
    setFeedback({
      type: "success",
      text: "Your report has been sent to the LearnFlow admin team. Administrators have been notified.",
      reportId: res.report.id || "",
    });
  };

  return (
    <main className="page-shell contact-page-shell">
      <div className="contact-page-header">
        <h1 className="contact-page-title">Contact Us</h1>
        <p className="contact-page-subtitle">
          Send the LearnFlow admin team a complaint, issue report, or feedback.
        </p>
      </div>

      <section className="panel-card contact-card">
        {feedback.text && (
          <div
            className={feedback.type === "error" ? "error-banner" : "success-message"}
            style={{ marginBottom: "1.25rem" }}
            role="status"
          >
            <p style={{ margin: 0 }}>
              {feedback.text}
              {feedback.reportId ? ` (Reference ID: ${feedback.reportId})` : ""}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="contact-form">
          <div className="contact-form-row">
            <div className="field-group">
              <label htmlFor="contactName">Name</label>
              <input
                id="contactName"
                type="text"
                placeholder="Your full name"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label htmlFor="contactEmail">Email</label>
              <input
                id="contactEmail"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => handleChange("email", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="contact-form-row">
            <div className="field-group">
              <label htmlFor="contactCategory">Report Type</label>
              <select
                id="contactCategory"
                value={form.category}
                onChange={(e) => handleChange("category", e.target.value)}
              >
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="contactSubject">Subject</label>
              <input
                id="contactSubject"
                type="text"
                placeholder="Brief summary of your report or complaint"
                value={form.subject}
                onChange={(e) => handleChange("subject", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="contactMessage">Message</label>
            <textarea
              id="contactMessage"
              rows={5}
              placeholder="Explain your complaint, course/certificate issue, or question in detail..."
              value={form.message}
              onChange={(e) => handleChange("message", e.target.value)}
              required
            />
          </div>

          <button type="submit" className="button" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send message"}
          </button>
        </form>
      </section>
    </main>
  );
}
