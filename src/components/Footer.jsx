import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { PROJECT_LINKS, TEAM_MEMBERS } from "../data/teamAndLinks.js";

// Renders the GitHub SVG icon.
function GitHubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.04 11.04 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

// Renders the LinkedIn SVG icon.
function LinkedInIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
    </svg>
  );
}

// Renders the book brand mark icon for the footer.
function BrandMarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

// Renders the global site footer with quick links, social menu, and back-to-top button.
export default function Footer() {
  const [showLinkedInMenu, setShowLinkedInMenu] = useState(false);
  const linkedInRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (linkedInRef.current && !linkedInRef.current.contains(e.target)) {
        setShowLinkedInMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Smoothly scrolls the window back to the top of the page.
  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="site-footer" aria-label="Site footer">
      <div className="site-footer-inner">
        <div className="site-footer-grid">
          <div className="site-footer-brand-col">
            <Link to="/" className="site-footer-brand">
              <span className="site-footer-brand-badge">
                <BrandMarkIcon />
              </span>
              <span className="site-footer-brand-name">
                Learn<em>Flow</em>
              </span>
            </Link>
            <p className="site-footer-desc">
              Manage video courses, interactive quizzes, AI study summaries, and verified certificates from one unified learning workspace.
            </p>
            <p className="site-footer-tagline">
              Built for clarity across students, instructors, and admins.
            </p>
          </div>

          <div className="site-footer-col">
            <h3 className="site-footer-heading">Quick navigation</h3>
            <ul className="site-footer-links">
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/about">About Us</Link>
              </li>
              <li>
                <Link to="/features">Features</Link>
              </li>
              <li>
                <Link to="/how-it-works">How It Works</Link>
              </li>
              <li>
                <Link to="/contact">Contact Us</Link>
              </li>
            </ul>
          </div>

          <div className="site-footer-col">
            <h3 className="site-footer-heading">Resources</h3>
            <ul className="site-footer-links">
              <li>
                <a href={PROJECT_LINKS.githubReadme} target="_blank" rel="noopener noreferrer">
                  Documentation
                </a>
              </li>
              <li>
                <a href={PROJECT_LINKS.githubReadme} target="_blank" rel="noopener noreferrer">
                  User Guide
                </a>
              </li>
              <li>
                <Link to="/faq">FAQs</Link>
              </li>
              <li>
                <a href={PROJECT_LINKS.githubIssues} target="_blank" rel="noopener noreferrer">
                  Help &amp; Support
                </a>
              </li>
              <li>
                <a href={PROJECT_LINKS.githubRepo} target="_blank" rel="noopener noreferrer">
                  GitHub Repository
                </a>
              </li>
            </ul>
          </div>

          <div className="site-footer-col">
            <h3 className="site-footer-heading">Contact us</h3>
            <p className="site-footer-contact-copy">
              <Link to="/contact" className="site-footer-contact-link">
                Submit a complaint or report
              </Link>
            </p>

            <div className="site-footer-socials">
              <a
                href={PROJECT_LINKS.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-social-btn"
                aria-label="Open EduStream GitHub Repository"
                title="GitHub Repository"
              >
                <GitHubIcon />
              </a>

              <div className="site-footer-linkedin-wrap" ref={linkedInRef}>
                <button
                  type="button"
                  className="site-footer-social-btn"
                  aria-label="Open team LinkedIn profiles"
                  aria-expanded={showLinkedInMenu}
                  title="Team LinkedIn Profiles"
                  onClick={() => setShowLinkedInMenu((prev) => !prev)}
                >
                  <LinkedInIcon />
                </button>

                {showLinkedInMenu && (
                  <div className="site-footer-linkedin-menu" role="menu">
                    <p className="site-footer-linkedin-title">Team LinkedIn</p>
                    {TEAM_MEMBERS.map((member) => (
                      <a
                        key={member.name}
                        href={member.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="site-footer-linkedin-item"
                        onClick={() => setShowLinkedInMenu(false)}
                      >
                        <span>{member.name}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="site-footer-bottom">
          <div className="site-footer-credits">
            <p>© {new Date().getFullYear()} LearnFlow (EduStream). All rights reserved.</p>
            <p className="site-footer-created-by">
              Created By-{" "}
              {TEAM_MEMBERS.map((member, idx) => (
                <React.Fragment key={member.name}>
                  <a
                    href={member.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-footer-creator-link"
                  >
                    {member.name}
                  </a>
                  {idx < TEAM_MEMBERS.length - 1 ? ", " : ""}
                </React.Fragment>
              ))}
            </p>
          </div>

          <button
            type="button"
            className="site-footer-top-btn"
            onClick={handleBackToTop}
          >
            Back to top ↑
          </button>
        </div>
      </div>
    </footer>
  );
}
