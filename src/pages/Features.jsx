import React from "react";
import { Link } from "react-router-dom";
import BlurText from "../components/BlurText.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";

const PLATFORM_FEATURES = [
  {
    tag: "Streaming & Lessons",
    title: "HTTP Range Video & Reading Modules",
    description:
      "Stream course lectures smoothly with timestamp resume, structured module playlists, and text reading lessons.",
  },
  {
    tag: "Assessments",
    title: "Timed MCQ Quizzes & Instant Grading",
    description:
      "Fullscreen timed quiz mode with auto-submit, immediate score breakdowns, answer reviews, and instructor explanations.",
  },
  {
    tag: "AI Study Companion",
    title: "Lesson Summaries & Practice Quizzes",
    description:
      "Generate concise lesson summaries and ephemeral practice quizzes powered by Gemini AI for faster revision.",
  },
  {
    tag: "Credentials",
    title: "Verified Completion Certificates",
    description:
      "Students automatically unlock unique EDU-prefixed certificates once all lessons are completed and the instructor finalizes the course.",
  },
  {
    tag: "Security",
    title: "JWT Auth & Email OTP Verification",
    description:
      "Every login, registration, and password reset is protected with hashed 6-digit email OTPs, bcrypt passwords, and role-based JWT guards.",
  },
  {
    tag: "Operations",
    title: "Admin Moderation & Audit Trail",
    description:
      "Manage user roles, course completion states, videos, quizzes, student certificates, contact reports, and live activity logs.",
  },
];

// Renders the platform capabilities and features showcase page.
export default function Features() {
  return (
    <main className="page-shell info-page-shell">
      <section className="course-masthead" style={{ marginBottom: "1.75rem" }}>
        <SilkBackground speed={1.0} />
        <div className="course-masthead-inner">
          <p className="eyebrow" style={{ color: "rgba(249,247,243,0.75)" }}>
            Platform Capabilities
          </p>
          <BlurText as="h1" text="Features built for modern learning." className="masthead-title" />
          <p className="masthead-desc">
            Every workflow on LearnFlow is engineered for clarity, security, and fast course delivery.
          </p>
        </div>
      </section>

      <section className="info-cards-grid">
        {PLATFORM_FEATURES.map((item) => (
          <SpotlightCard
            key={item.title}
            as="article"
            theme="light"
            spotlightColor="#1F3FB0"
            intensity={0.08}
            borderGlow={0.35}
            className="panel-card"
          >
            <p className="eyebrow">{item.tag}</p>
            <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.35rem" }}>{item.title}</h2>
            <p className="placeholder-text" style={{ margin: 0 }}>
              {item.description}
            </p>
          </SpotlightCard>
        ))}
      </section>

      <div className="actions" style={{ marginTop: "2rem" }}>
        <Link to="/courses" className="button">
          Browse Published Courses
        </Link>
        <Link to="/how-it-works" className="button secondary">
          See How It Works
        </Link>
      </div>
    </main>
  );
}
