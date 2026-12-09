import React from "react";
import { Link, useNavigate } from "react-router-dom";
import CourseCover from "./CourseCover.jsx";
import SpotlightCard from "./SpotlightCard.jsx";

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
      intensity={0.09}
      spotlightSize={260}
      borderGlow={0.55}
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
          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            {isEnrolled && <span className="badge badge-published">Enrolled</span>}
            {isRevoked && <span className="badge badge-draft">Access Revoked</span>}
            {formattedDate && <span className="catalog-card-date">{formattedDate}</span>}
          </div>
        </div>

        <h3 className="catalog-card-title">{title}</h3>
        <p className="catalog-card-description">{description}</p>
        <p className="catalog-card-videos">
          Published Videos: <strong>{course.publishedVideoCount || 0}</strong>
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
            <span>View Details</span>
            <span className="catalog-card-arrow" aria-hidden="true">→</span>
          </Link>

          {isEnrolled ? (
            <Link
              to={`/course-details?id=${courseId}`}
              className="catalog-enroll-btn is-open"
            >
              Open Course →
            </Link>
          ) : isRevoked ? (
            <button type="button" className="catalog-enroll-btn" disabled>
              Access Revoked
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
