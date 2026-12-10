import React, { useState } from "react";
import { Link } from "react-router-dom";
import BlurText from "../components/BlurText.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import { PROJECT_LINKS } from "../data/teamAndLinks.js";

const FAQ_ITEMS = [
  {
    q: "How do I sign up and verify my LearnFlow account?",
    a: "Go to the Register page, choose Student or Instructor, and submit your details. A 6-digit verification OTP will be sent to your email. Your account is activated immediately once you enter the code.",
  },
  {
    q: "Why do I receive an OTP and a sign-in alert email when logging in?",
    a: "LearnFlow protects every sign-in with 2-step email OTP verification and sends a confirmation email after every successful login so you are always aware of activity on your account.",
  },
  {
    q: "How do I earn a Verified Certificate for a course?",
    a: "Enroll in a published course, complete 100% of its published lessons/videos, and ensure the instructor has marked the course content as completed. Your EDU-prefixed certificate can then be viewed and verified from your Profile or Course Details page.",
  },
  {
    q: "What should I do if my certificate was removed or revoked?",
    a: "If an administrator removes a certificate, you will receive both an in-app notification and an email. Please contact your course instructor directly or file a report through our Contact Us page if you believe there was a misunderstanding.",
  },
  {
    q: "How do course quizzes and AI practice quizzes work?",
    a: "Instructors publish timed MCQ quizzes on courses that grade automatically upon submission and show explanations. Students can also generate optional AI lesson summaries and practice quizzes directly on published reading or video lessons.",
  },
  {
    q: "How can I report a bug, complaint, or get support?",
    a: "Use the Contact Us page to send a complaint or report directly to the LearnFlow administrators, or open a technical issue on our GitHub Issues tracker.",
  },
];

// Renders the frequently asked questions accordion page.
export default function Faq() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <main className="page-shell info-page-shell" style={{ maxWidth: "880px" }}>
      <section className="course-masthead" style={{ marginBottom: "1.75rem" }}>
        <SilkBackground speed={1.0} />
        <div className="course-masthead-inner">
          <p className="eyebrow" style={{ color: "rgba(249,247,243,0.75)" }}>
            Resources · Help Center
          </p>
          <BlurText as="h1" text="Frequently Asked Questions" className="masthead-title" />
          <p className="masthead-desc">
            Quick answers about accounts, courses, quizzes, certificates, and support on LearnFlow.
          </p>
        </div>
      </section>

      <section className="panel-card">
        <div className="faq-list">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q} className={`faq-item ${isOpen ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="faq-question-btn"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                >
                  <span>{item.q}</span>
                  <span className="faq-toggle-icon" aria-hidden="true">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && <p className="faq-answer">{item.a}</p>}
              </div>
            );
          })}
        </div>

        <div className="actions" style={{ marginTop: "1.75rem" }}>
          <Link to="/contact" className="button">
            Contact Us / File a Report
          </Link>
          <a
            href={PROJECT_LINKS.githubIssues}
            target="_blank"
            rel="noopener noreferrer"
            className="button secondary"
          >
            Open GitHub Issues ↗
          </a>
        </div>
      </section>
    </main>
  );
}
