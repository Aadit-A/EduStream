import React from "react";
import { Link } from "react-router-dom";
import BlurText from "../components/BlurText.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";
import { PROJECT_LINKS, TEAM_MEMBERS } from "../data/teamAndLinks.js";

// Renders the About page detailing the LearnFlow mission and project team.
export default function About() {
  return (
    <main className="page-shell info-page-shell">
      <section className="course-masthead" style={{ marginBottom: "1.75rem" }}>
        <SilkBackground speed={1.0} />
        <div className="course-masthead-inner">
          <p className="eyebrow" style={{ color: "rgba(249,247,243,0.75)" }}>
            About EduStream · LearnFlow
          </p>
          <BlurText as="h1" text="Structured learning, built cleanly." className="masthead-title" />
          <p className="masthead-desc">
            LearnFlow brings video lectures, reading modules, timed assessments, AI study support, and verified completion certificates into one unified academic platform.
          </p>
        </div>
      </section>

      <section className="panel-card" style={{ marginBottom: "1.75rem" }}>
        <p className="eyebrow">Our Mission</p>
        <h2 style={{ marginTop: 0 }}>Why we built LearnFlow</h2>
        <p>
          Modern online learning tools often scatter videos, quizzes, study notes, and certificates across disconnected apps. LearnFlow unifies the full workflow for students, instructors, and administrators with role-based access, OTP-verified accounts, real-time notifications, and verifiable certificates.
        </p>
        <div className="actions">
          <Link to="/courses" className="button">
            Explore Courses
          </Link>
          <a
            href={PROJECT_LINKS.githubRepo}
            target="_blank"
            rel="noopener noreferrer"
            className="button secondary"
          >
            View on GitHub ↗
          </a>
        </div>
      </section>

      <section className="panel-card">
        <p className="eyebrow">Project Team</p>
        <h2 style={{ marginTop: 0 }}>Created By</h2>
        <div className="info-team-grid">
          {TEAM_MEMBERS.map((member) => (
            <SpotlightCard
              key={member.name}
              as="article"
              theme="light"
              spotlightColor="#1F3FB0"
              intensity={0.08}
              borderGlow={0.35}
              className="info-team-card"
            >
              <h3 style={{ margin: "0 0 0.35rem" }}>{member.name}</h3>
              <p className="placeholder-text" style={{ margin: "0 0 0.85rem", fontSize: "0.88rem" }}>
                EduStream / LearnFlow Contributor
              </p>
              <a
                href={member.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="button secondary"
                style={{ padding: "0.45rem 0.9rem", fontSize: "0.85rem" }}
              >
                LinkedIn Profile ↗
              </a>
            </SpotlightCard>
          ))}
        </div>
      </section>
    </main>
  );
}
