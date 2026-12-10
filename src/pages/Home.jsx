import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { animate, stagger } from "animejs";
import { useAuth } from "../context/AuthContext.jsx";
import { apiGet } from "../api/api.js";
import CourseCover from "../components/CourseCover.jsx";
import MaskedHeading from "../components/MaskedHeading.jsx";
import SpecularButton from "../components/SpecularButton.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import BlurText from "../components/BlurText.jsx";
import CountUp from "../components/CountUp.jsx";
import Magnet from "../components/Magnet.jsx";
import "../styles/archive.css";

const HEADLINE_WORDS = [
  { text: "Knowledge,", italic: false },
  { text: "curated", italic: true },
  { text: "like", italic: false },
  { text: "a", italic: false },
  { text: "timeless", italic: false },
  { text: "library.", italic: true },
];

// Renders a right arrow SVG icon.
function ArrowRightIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

// Renders a video camera SVG icon.
function VideoIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="6" width="14" height="12" rx="2" />
      <path d="m16 10 6-3v10l-6-3z" />
    </svg>
  );
}

const MARQUEE_ITEMS = [
  "Interactive 3D Book Archive",
  "Structured Week-by-Week Modules",
  "Timed MCQ Assessments",
  "LearnFlow Verified Certificates",
  "Real-Time Cohort Analytics",
  "Adaptive Streaming Lectures",
];

// Renders the public landing showcase or role-specific authenticated dashboard.
export default function Home() {
  const { currentUser, isLoggedIn, logout, loading } = useAuth();
  const navigate = useNavigate();
  const heroRef = useRef(null);
  const studentDashRef = useRef(null);

  // Guest / Archive showcase state
  const [featuredCourses, setFeaturedCourses] = useState([]);
  const [totalPublished, setTotalPublished] = useState(0);
  const [categoryCount, setCategoryCount] = useState(0);

  // Authenticated Student dashboard state
  const [enrollments, setEnrollments] = useState([]);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);

  const fetchArchivePreview = useCallback(async () => {
    const data = await apiGet("/courses");
    if (!Array.isArray(data)) return;
    const published = data.filter((c) => c && c.status === "published");
    const uniqueCategories = new Set(
      published.map((c) => (c.category || "General").trim())
    );
    setTotalPublished(published.length);
    setCategoryCount(uniqueCategories.size);
    setFeaturedCourses(published.slice(0, 3));
  }, []);

  const fetchStudentDashboard = useCallback(async () => {
    if (!currentUser || currentUser.role !== "student") return;
    setIsLoadingDashboard(true);
    const myEnrollments = await apiGet("/courses/my-enrollments");
    setEnrollments(Array.isArray(myEnrollments) ? myEnrollments : []);
    setIsLoadingDashboard(false);
  }, [currentUser]);

  useEffect(() => {
    fetchArchivePreview();
  }, [fetchArchivePreview]);

  useEffect(() => {
    if (currentUser?.role === "student") {
      fetchStudentDashboard();
    }
  }, [currentUser, fetchStudentDashboard]);

  // Anime.js split-text & staggered choreography for guest/landing view
  useEffect(() => {
    if (loading || isLoggedIn || !heroRef.current) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const words = heroRef.current.querySelectorAll(".home-word");
    if (words.length) {
      animate(words, {
        translateY: ["110%", "0%"],
        opacity: [0, 1],
        duration: 780,
        delay: stagger(55),
        ease: "outExpo",
      });
    }

    const fadeItems = heroRef.current.querySelectorAll(".home-anim-fade");
    if (fadeItems.length) {
      animate(fadeItems, {
        opacity: [0, 1],
        translateY: [16, 0],
        duration: 650,
        delay: stagger(75, { start: 220 }),
        ease: "outCubic",
      });
    }
  }, [loading, isLoggedIn]);

  useEffect(() => {
    if (featuredCourses.length === 0 || isLoggedIn || !heroRef.current) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const books = heroRef.current.querySelectorAll(".home-fan-book");
    if (books.length) {
      animate(books, {
        opacity: [0, 1],
        duration: 720,
        delay: stagger(90, { start: 120 }),
        ease: "outExpo",
      });
    }
  }, [featuredCourses.length, isLoggedIn]);

  // Anime.js single restrained entrance for the Student Workspace & enrolled volumes
  useEffect(() => {
    if (
      loading ||
      !isLoggedIn ||
      currentUser?.role !== "student" ||
      isLoadingDashboard ||
      !studentDashRef.current
    ) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const items = Array.from(
      studentDashRef.current.querySelectorAll(".student-anim-enter")
    ).slice(0, 7);
    if (!items.length) return;

    animate(items, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 380,
      delay: stagger(45),
      ease: "outExpo",
    });
  }, [loading, isLoggedIn, currentUser?.role, isLoadingDashboard, enrollments.length]);

  // Logs out the current user and navigates back to the login screen.
  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  if (loading) {
    return (
      <main className="home-archive">
        <p className="archive-loading-text">Opening the archive...</p>
      </main>
    );
  }

  // ── GUEST / PUBLIC LEARNING ARCHIVE ENTRANCE ─────────────────────────
  if (!isLoggedIn || !currentUser) {
    return (
      <main ref={heroRef} className="home-archive">
        <section className="home-hero">
          <div>
            <div className="pulse-beacon-pill home-anim-fade">
              <span className="pulse-beacon-ring" aria-hidden="true" />
              <span>LIVE · INTERACTIVE LEARNING STUDIO</span>
            </div>

            <h1 className="home-headline">
              {HEADLINE_WORDS.map((word, i) => (
                <span key={i} className="home-word-mask">
                  <span
                    className={`home-word ${word.italic ? "home-headline-italic" : ""}`}
                  >
                    {word.text}
                  </span>
                </span>
              ))}
            </h1>

            <p className="home-lead home-anim-fade">
              An editorial digital library where instructors publish structured
              readings, video lectures, and timed quizzes, and students explore
              curated volumes in an interactive 3D archive.
            </p>

            <div className="home-actions home-anim-fade">
              <Magnet padding={36} magnetStrength={0.18}>
                <SpecularButton
                  to="/courses"
                  size="lg"
                  radius={6}
                  tint="#1F3FB0"
                  tintOpacity={0.22}
                  textColor="#F4F2ED"
                  lineColor="#8DA8FF"
                  baseColor="#17181C"
                  followMouse
                  proximity={240}
                >
                  Explore the Archive <span aria-hidden="true">→</span>
                </SpecularButton>
              </Magnet>
              <Link to="/login" className="home-btn-secondary">
                Sign In
              </Link>
              <Link to="/register" className="home-btn-secondary">
                Create Account
              </Link>
            </div>
          </div>

          <div className="home-showcase home-anim-fade" aria-label="Featured volumes">
            <div className="home-showcase-halo" aria-hidden="true" />
            {featuredCourses.length > 0 ? (
              <div className="home-fan-stage is-floating">
                {featuredCourses.map((course, idx) => {
                  const fanClass =
                    featuredCourses.length === 1 ? "fan-single" : `fan-${idx}`;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      className={`home-fan-book ${fanClass}`}
                      onClick={() =>
                        navigate(
                          `/course-details?id=${encodeURIComponent(course.id || "")}`
                        )
                      }
                      aria-label={`Open ${course.title}`}
                    >
                      <CourseCover
                        title={course.title || "Untitled Course"}
                        category={course.category || "General"}
                        editionNumber={idx + 1}
                      />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="home-seal-card">
                <span className="archive-eyebrow">Archive Status</span>
                <h2 className="archive-empty-title">Ready for first edition</h2>
                <p className="archive-empty-message">
                  Published courses will appear here automatically.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Infinite Kinetic Discipline Ticker */}
        <section className="home-marquee-wrap" aria-label="Platform highlights">
          <div className="home-marquee-track">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={idx} className="home-marquee-item">
                <span className="home-marquee-dot" aria-hidden="true" />
                {item}
              </span>
            ))}
          </div>
        </section>

        {/* Watermelon Bento Metric Strip */}
        <section className="home-bento-metrics home-anim-fade" aria-label="Archive statistics">
          <SpotlightCard
            as="div"
            theme="dark"
            spotlightColor="#4D7CFE"
            intensity={0.22}
            borderGlow={0.7}
            className="bento-metric-card bento-metric-featured"
          >
            <SilkBackground speed={1.1} />
            <div className="bento-metric-content">
              <div className="bento-metric-top">
                <span className="bento-kicker">INDEXED VOLUMES</span>
                <span className="pulse-beacon-dot" aria-hidden="true" />
              </div>
              <strong className="bento-metric-num is-light">
                <CountUp to={totalPublished} />
              </strong>
              <span className="bento-metric-label is-light">
                Published Courses Ready to Read &amp; Stream
              </span>
            </div>
          </SpotlightCard>

          <SpotlightCard
            as="div"
            theme="light"
            spotlightColor="#1F3FB0"
            intensity={0.14}
            borderGlow={0.65}
            className="bento-metric-card"
          >
            <div className="bento-metric-top">
              <span className="bento-kicker">DISCIPLINES</span>
              <span className="bento-chip">LIVE</span>
            </div>
            <strong className="bento-metric-num">
              <CountUp to={categoryCount} />
            </strong>
            <span className="bento-metric-label">
              Active Academic Disciplines Across the Archive
            </span>
          </SpotlightCard>

          <SpotlightCard
            as="div"
            theme="light"
            spotlightColor="#1F3FB0"
            intensity={0.14}
            borderGlow={0.65}
            className="bento-metric-card"
          >
            <div className="bento-metric-top">
              <span className="bento-kicker">ACCESS STUDIO</span>
              <span className="bento-chip">JWT + OTP</span>
            </div>
            <strong className="bento-metric-num">
              <CountUp to={3} />
            </strong>
            <span className="bento-metric-label">
              Verified Roles (Student, Instructor, Admin)
            </span>
          </SpotlightCard>
        </section>

        <section
          style={{
            padding: "2.75rem 0 1.25rem",
            borderBottom: "1px solid var(--archive-border)",
          }}
          aria-label="Archive manifesto"
        >
          <MaskedHeading
            as="h2"
            text="A living library of open knowledge."
            mediaType="image"
            fillScale={1.25}
            parallax={28}
            reveal="scale"
            trigger="view"
            spotlight
            spotlightRadius={180}
            outline
            className="home-manifesto-heading"
          />
        </section>

        {/* Watermelon Bento Interactive Feature Pillars */}
        <section className="home-pillars-bento home-anim-fade" aria-label="Platform capabilities">
          <SpotlightCard
            as="article"
            theme="light"
            spotlightColor="#1F3FB0"
            intensity={0.12}
            borderGlow={0.6}
            className="bento-feature-card"
          >
            <div className="bento-feature-header">
              <span className="archive-eyebrow" style={{ marginBottom: 0 }}>
                For Students
              </span>
              <span className="pulse-beacon-inline">
                <span className="pulse-beacon-dot" aria-hidden="true" />
                CERTIFIED TRACK
              </span>
            </div>

            <h2 className="home-pillar-title">
              Browse, Learn &amp; Earn Certificates
            </h2>
            <p className="home-pillar-text">
              Explore published volumes along our 3D curved archive, study
              structured readings and video lectures, test yourself on timed MCQ
              quizzes, and earn LearnFlow Verified Certificates.
            </p>

            {/* Mini Live Bento UI Preview */}
            <div className="bento-preview-widget" aria-hidden="true">
              <div className="bento-preview-row">
                <span className="bento-preview-label">
                  Module Progress · Week 04
                </span>
                <span className="bento-preview-value">84%</span>
              </div>
              <div className="bento-preview-bar">
                <span className="bento-preview-bar-fill" />
              </div>
              <div className="bento-preview-foot">
                <span className="bento-preview-tag">LearnFlow Verified Seal</span>
                <span className="bento-preview-status">Unlocked on 100%</span>
              </div>
            </div>

            <Link to="/courses" className="home-pillar-link">
              Open Student Library →
            </Link>
          </SpotlightCard>

          <SpotlightCard
            as="article"
            theme="dark"
            spotlightColor="#60A5FA"
            intensity={0.18}
            borderGlow={0.65}
            className="bento-feature-card bento-feature-dark"
          >
            <div className="bento-feature-header">
              <span className="bento-kicker">For Instructors</span>
              <span className="bento-timer-chip">
                <span className="pulse-beacon-dot is-cyan" aria-hidden="true" />
                QUIZ ENGINE
              </span>
            </div>

            <h2 className="home-pillar-title is-light">
              Author, Teach &amp; Track Progress
            </h2>
            <p className="home-pillar-text is-light">
              Draft courses privately, build Coursera-style module readings,
              upload streaming videos, craft timed MCQ quizzes with
              explanations, and monitor student completion rates.
            </p>

            {/* Mini Live Quiz & Analytics Preview */}
            <div className="bento-preview-widget is-dark" aria-hidden="true">
              <div className="bento-preview-row">
                <span className="bento-preview-label is-light">
                  Timed Assessment · Live Cohort
                </span>
                <span className="bento-preview-pill">15:00 Timer</span>
              </div>
              <div className="bento-quiz-mini-opts">
                <span className="bento-mini-opt is-active">
                  A · Asymptotic O(log n)
                </span>
                <span className="bento-mini-opt">B · Linear O(n)</span>
              </div>
              <div className="bento-preview-foot">
                <span className="bento-preview-label is-light">
                  Instant Rationale + Score Sync
                </span>
              </div>
            </div>

            <Link to="/login" className="home-pillar-link is-light">
              Sign In as Instructor →
            </Link>
          </SpotlightCard>
        </section>
      </main>
    );
  }

  // ── INSTRUCTOR / ADMIN AUTHENTICATED FOLIO ───────────────────────────
  if (currentUser.role !== "student") {
    return (
      <main className="home-archive" id="protectedDashboard">
        <section className="course-masthead" style={{ maxWidth: "820px", margin: "1.5rem auto" }}>
          <SilkBackground />
          <div className="course-masthead-inner">
            <div className="pulse-beacon-pill is-dark" style={{ marginBottom: "0.9rem" }}>
              <span className="pulse-beacon-ring" aria-hidden="true" />
              <span>AUTHENTICATED {currentUser.role.toUpperCase()} STUDIO</span>
            </div>

            <div className="home-session-top">
              <BlurText
                as="h1"
                id="welcomeMessage"
                text={`Welcome, ${currentUser.name}`}
                className="masthead-title"
              />
              <span className="badge masthead-count-pill">{currentUser.role}</span>
            </div>

            <div className="home-session-meta" style={{ color: "rgba(244, 242, 237, 0.78)" }}>
              <span id="roleMessage">Role: {currentUser.role}</span>
              <span id="sessionStatusText">Logged in: Yes</span>
            </div>

            <div className="home-actions">
              <SpecularButton
                to={currentUser.role === "admin" ? "/admin" : "/instructor"}
                size="lg"
                radius={6}
                tint="#38BDF8"
                tintOpacity={0.22}
                textColor="#111626"
                lineColor="#FFFFFF"
                baseColor="#F4F2ED"
                followMouse
                proximity={220}
              >
                {currentUser.role === "admin"
                  ? "Go to Admin Panel →"
                  : "Go to Instructor Panel →"}
              </SpecularButton>

              <Link to="/profile" className="button secondary">
                Profile &amp; Settings
              </Link>

              <button
                type="button"
                id="logoutButton"
                className="button secondary"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // ── AUTHENTICATED STUDENT ARCHIVE WORKSPACE ──────────────────────────
  const publishedEnrollments = enrollments.filter(
    (e) => e.courseId && e.courseId.status === "published"
  );
  const activeCount = publishedEnrollments.filter((e) => e.hasAccess).length;
  const totalPublishedVideos = publishedEnrollments.reduce(
    (sum, e) => sum + Number(e.courseId?.publishedVideoCount || 0),
    0
  );

  return (
    <main
      ref={studentDashRef}
      className="page-shell home-shell student-workspace-shell"
      id="protectedDashboard"
    >
      <section className="student-workspace-header student-anim-enter">
        <div className="student-workspace-top">
          <div className="student-workspace-identity">
            <p className="student-workspace-eyebrow">Student workspace</p>
            <BlurText
              as="h1"
              id="welcomeMessage"
              text="Learning library"
              delay={35}
              className="student-workspace-title"
            />
            <p id="roleMessage" className="student-workspace-subtitle">
              {currentUser.name} · Student account
            </p>
          </div>

          <div className="student-workspace-actions">
            <Magnet padding={24} magnetStrength={0.1}>
              <Link to="/courses" className="student-primary-btn">
                <span>Browse courses</span>
                <ArrowRightIcon />
              </Link>
            </Magnet>
          </div>
        </div>

        <div className="student-ledger-strip" aria-label="Enrollment summary">
          <div className="student-ledger-cell">
            <span className="student-ledger-label">Enrolled courses</span>
            <strong className="student-ledger-value">
              <CountUp to={publishedEnrollments.length} duration={460} />
            </strong>
          </div>
          <div className="student-ledger-cell">
            <span className="student-ledger-label">Active access</span>
            <strong className="student-ledger-value">
              <CountUp to={activeCount} duration={460} />
            </strong>
          </div>
          <div className="student-ledger-cell">
            <span className="student-ledger-label">Published videos</span>
            <strong className="student-ledger-value">
              <CountUp to={totalPublishedVideos} duration={460} />
            </strong>
          </div>
        </div>
      </section>

      {/* SECTION 1: MY ENROLLED COURSES */}
      <section className="dashboard-section" aria-labelledby="enrolledCoursesHeading">
        <div className="section-header-row student-section-header">
          <div className="student-section-heading-group">
            <h2 id="enrolledCoursesHeading" className="student-section-heading">
              Enrolled courses
            </h2>
            <span className="student-section-count">
              {publishedEnrollments.length}
            </span>
          </div>
          <Link to="/courses" className="student-section-link">
            <span>View catalog</span>
            <ArrowRightIcon />
          </Link>
        </div>

        {isLoadingDashboard ? (
          <div className="empty-state">
            <p>Loading your enrolled courses...</p>
          </div>
        ) : publishedEnrollments.length === 0 ? (
          <div className="empty-state student-empty-state">
            <p>You have not enrolled in any published courses yet.</p>
            <Link to="/courses" className="student-primary-btn" style={{ marginTop: "1rem" }}>
              <span>Browse courses</span>
              <ArrowRightIcon />
            </Link>
          </div>
        ) : (
          <div className="student-enrolled-grid">
            {publishedEnrollments.map((enrollment, idx) => {
              const course = enrollment.courseId;
              const courseUrl = `/course-details?id=${encodeURIComponent(course.id)}`;
              const videoCount = Number(course.publishedVideoCount || 0);
              return (
                <SpotlightCard
                  key={enrollment.id}
                  as="article"
                  theme="light"
                  spotlightColor="#1F3FB0"
                  intensity={0.04}
                  spotlightSize={280}
                  borderGlow={0.22}
                  className="enrolled-course-card student-anim-enter"
                >
                  <Link
                    to={courseUrl}
                    className="enrolled-card-cover-link"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <div className="enrolled-card-cover-frame">
                      <CourseCover
                        title={course.title || "Untitled Course"}
                        category={course.category || "General"}
                        editionNumber={idx + 1}
                      />
                    </div>
                  </Link>

                  <div className="enrolled-card-body">
                    <div className="enrolled-card-meta">
                      <span className="enrolled-card-category">
                        {course.category || "General"}
                      </span>
                      <span
                        className={`status-pill ${
                          enrollment.hasAccess ? "is-active" : "is-revoked"
                        }`}
                      >
                        <span className="status-pill-dot" aria-hidden="true" />
                        {enrollment.hasAccess ? "Active access" : "Access revoked"}
                      </span>
                    </div>

                    <h3 className="enrolled-card-title">{course.title}</h3>
                    <p className="enrolled-card-desc">
                      {course.description || "No description available."}
                    </p>

                    <div className="enrolled-card-footer">
                      <span className="enrolled-card-videos">
                        <VideoIcon />
                        <span>
                          {videoCount} {videoCount === 1 ? "video" : "videos"}
                        </span>
                      </span>
                      <Link to={courseUrl} className="enrolled-open-btn">
                        <span>Open course</span>
                        <ArrowRightIcon />
                      </Link>
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
