import React from "react";
import { Link, useNavigate } from "react-router-dom";
import CourseCover from "./CourseCover.jsx";
import SpotlightCard from "./SpotlightCard.jsx";

// Renders a directional arrow icon for course card buttons.
function ArrowIcon() {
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

// Renders a video camera icon next to the published video count.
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

// Displays a spotlight course card with cover art, metadata, and enroll/open actions.
export default function CourseCard({
  course,
  index,
  enrollment,
  enrollingId,
  onEnroll,
}) {
  const navigate = useNavigate();

  const title = course.title || "Untitled Course";
  const category = course.category || "General";
  const description = course.description || "No description available.";
  const courseId = encodeURIComponent(course.id || "");
  const isEnrolled = Boolean(enrollment && enrollment.hasAccess);
  const isRevoked = Boolean(enrollment && !enrollment.hasAccess);
  const videoCount = Number(course.publishedVideoCount || 0);

  const formattedDate = course.createdAt
    ? new Date(course.createdAt).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <SpotlightCard
      as="article"
      theme="light"
      spotlightColor="#1F3FB0"
      intensity={0.04}
      spotlightSize={260}
      borderGlow={0.22}
      className="catalog-card"
      data-course-id={course.id || ""}
    >
      <Link
        to={`/course-details?id=${courseId}`}
        className="catalog-card-cover-link"
        tabIndex={-1}
        aria-hidden="true"
      >
        <div className="catalog-card-cover-frame">
          <CourseCover
            title={title}
            category={category}
            editionNumber={index + 1}
          />
        </div>
      </Link>

      <div className="catalog-card-body">
        <div className="catalog-card-meta">
          <span className="catalog-card-category">{category}</span>
          <div className="catalog-card-status-group">
            {isEnrolled && (
              <span className="status-pill is-active">
                <span className="status-pill-dot" aria-hidden="true" />
                Enrolled
              </span>
            )}
            {isRevoked && (
              <span className="status-pill is-revoked">
                <span className="status-pill-dot" aria-hidden="true" />
                Access revoked
              </span>
            )}
            {formattedDate && <span className="catalog-card-date">{formattedDate}</span>}
          </div>
        </div>

        <h3 className="catalog-card-title">{title}</h3>
        <p className="catalog-card-description">{description}</p>
        <p className="catalog-card-videos">
          <VideoIcon />
          <span>
            {videoCount} {videoCount === 1 ? "video" : "videos"}
          </span>
        </p>

        <div className="catalog-card-actions">
          <Link
            to={`/course-details?id=${courseId}`}
            className="catalog-card-link"
            aria-label={`View details for ${title}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate(`/course-details?id=${courseId}`);
              }
            }}
          >
            <span>View details</span>
            <span className="catalog-card-arrow" aria-hidden="true">
              <ArrowIcon />
            </span>
          </Link>

          {isEnrolled ? (
            <Link
              to={`/course-details?id=${courseId}`}
              className="catalog-enroll-btn is-open"
            >
              <span>Open course</span>
              <ArrowIcon />
            </Link>
          ) : isRevoked ? (
            <button type="button" className="catalog-enroll-btn" disabled>
              Access revoked
            </button>
          ) : (
            <button
              type="button"
              className="catalog-enroll-btn"
              disabled={enrollingId === course.id}
              onClick={() => onEnroll && onEnroll(course)}
            >
              {enrollingId === course.id ? "Enrolling..." : "Enroll"}
            </button>
          )}
        </div>
      </div>
    </SpotlightCard>
  );
}
