import React from "react";
import { Link } from "react-router-dom";
import BlurText from "../components/BlurText.jsx";
import SilkBackground from "../components/SilkBackground.jsx";

const WORKFLOW_STEPS = [
  {
    role: "01 · Students",
    title: "Enroll, Learn, and Earn Verified Certificates",
    points: [
      "Create an account and verify via 6-digit email OTP.",
      "Browse published courses, enroll in one click, and stream video or reading modules.",
      "Track progress automatically, attempt timed quizzes, and generate AI practice quizzes.",
      "Claim your unique Verified Certificate when you complete 100% of a finalized course.",
    ],
  },
  {
    role: "02 · Instructors",
    title: "Author Courses, Videos, and Assessments",
    points: [
      "Create draft courses, organize modules with videos and text readings, and publish when ready.",
      "Build MCQ quizzes manually or draft questions with AI assistance.",
      "Monitor student completion rates and mark course content complete to unlock certificates.",
    ],
  },
  {
    role: "03 · Administrators",
    title: "Oversee Accounts, Content, and Reports",
    points: [
      "Update user roles, verification status, and student enrollments from the Admin Panel.",
      "Moderate course visibility, completion states, individual videos, quizzes, and certificates.",
      "Review incoming Contact Us complaints and inspect the full Course Activity Logs audit trail.",
    ],
  },
];

// Renders the step-by-step platform workflow page.
export default function HowItWorks() {
  return (
    <main className="page-shell info-page-shell">
      <section className="course-masthead" style={{ marginBottom: "1.75rem" }}>
        <SilkBackground speed={1.0} />
        <div className="course-masthead-inner">
          <p className="eyebrow" style={{ color: "rgba(249,247,243,0.75)" }}>
            Platform Guide
          </p>
          <BlurText as="h1" text="How LearnFlow works." className="masthead-title" />
          <p className="masthead-desc">
            A clear three-role architecture designed so learners, educators, and admins stay in sync.
          </p>
        </div>
      </section>

      <div className="info-steps-stack">
        {WORKFLOW_STEPS.map((step) => (
          <section key={step.role} className="panel-card">
            <p className="eyebrow">{step.role}</p>
            <h2 style={{ margin: "0 0 0.75rem" }}>{step.title}</h2>
            <ul className="info-bullet-list">
              {step.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="actions" style={{ marginTop: "2rem" }}>
        <Link to="/faq" className="button">
          Read FAQs
        </Link>
        <Link to="/contact" className="button secondary">
          Contact Us
        </Link>
      </div>
    </main>
  );
}
