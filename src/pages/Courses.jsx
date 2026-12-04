import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../api/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Courses() {
  const { currentUser, isLoggedIn } = useAuth();
  const [courses, setCourses] = useState([]);
  const [enrollmentsByCourse, setEnrollmentsByCourse] = useState({});
  const [sortDirection, setSortDirection] = useState("az");
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState(null);
  const [enrollFeedback, setEnrollFeedback] = useState({ type: "", text: "" });
  const navigate = useNavigate();

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    const allCourses = await apiGet("/courses");
    const published = (Array.isArray(allCourses) ? allCourses : []).filter(
      (course) => course && course.status === "published"
    );
    setCourses(published);
    setLoading(false);
  }, []);

  const fetchMyEnrollments = useCallback(async () => {
    if (!isLoggedIn || currentUser?.role !== "student") {
      setEnrollmentsByCourse({});
      return;
    }
    const list = await apiGet("/courses/my-enrollments");
    const map = {};
    (Array.isArray(list) ? list : []).forEach((item) => {
      const cId = item?.courseId?.id || item?.courseId?._id || item?.courseId;
      if (cId) {
        map[String(cId)] = item;
      }
    });
    setEnrollmentsByCourse(map);
  }, [isLoggedIn, currentUser]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  useEffect(() => {
    fetchMyEnrollments();
  }, [fetchMyEnrollments]);

  const handleEnroll = async (course) => {
    if (!isLoggedIn) {
      navigate("/login");
      return;
    }

    if (currentUser?.role !== "student") {
      setEnrollFeedback({
        type: "error",
        text: "Only student accounts can enroll in courses.",
      });
      return;
    }

    setEnrollingId(course.id);
    setEnrollFeedback({ type: "", text: "" });
    const res = await apiPost(`/courses/${course.id}/enroll`, {});
    setEnrollingId(null);

    if (!res || !res.id) {
      setEnrollFeedback({
        type: "error",
        text: res?.message || "Unable to enroll in this course.",
      });
      return;
    }

    setEnrollFeedback({
      type: "success",
      text: `Successfully enrolled in "${course.title}"!`,
    });
    await fetchMyEnrollments();
  };

  const sortedCourses = [...courses].sort((a, b) => {
    const aTitle = (a.title || "").toLowerCase();
    const bTitle = (b.title || "").toLowerCase();

    if (aTitle < bTitle) return sortDirection === "az" ? -1 : 1;
    if (aTitle > bTitle) return sortDirection === "az" ? 1 : -1;
    return 0;
  });

  return (
    <main className="page-shell">
      <section className="page-hero">
        <p className="eyebrow">Student Portal</p>
        <h1>Published Courses</h1>
        <p>Explore the latest learning resources available to students.</p>
      </section>

      <div className="sort-row">
        <label htmlFor="sortCourses">Sort by title:</label>
        <select
          id="sortCourses"
          value={sortDirection}
          onChange={(e) => setSortDirection(e.target.value)}
        >
          <option value="az">A-Z</option>
          <option value="za">Z-A</option>
        </select>
      </div>

      <p id="courseCount" className="course-count">
        Published Courses: {loading ? "..." : sortedCourses.length}
      </p>

      {enrollFeedback.text && (
        <div
          className={enrollFeedback.type === "error" ? "error-banner" : "success-message"}
          style={{ marginBottom: "1.25rem" }}
          role="status"
        >
          <p style={{ margin: 0 }}>{enrollFeedback.text}</p>
        </div>
      )}

      {loading ? (
        <div className="empty-state">
          <p>Loading published courses...</p>
        </div>
      ) : sortedCourses.length === 0 ? (
        <div className="empty-state">
          <p>No published courses are available right now.</p>
        </div>
      ) : (
        <section id="coursesContainer" className="courses-grid" aria-live="polite">
          {sortedCourses.map((course) => {
            const title = course.title || "Untitled Course";
            const category = course.category || "General";
            const description = course.description || "No description available.";
            const courseId = encodeURIComponent(course.id || "");
            const enrollment = enrollmentsByCourse[String(course.id)];
            const isEnrolled = Boolean(enrollment && enrollment.hasAccess);
            const isRevoked = Boolean(enrollment && !enrollment.hasAccess);

            return (
              <article
                key={course.id}
                className="course-card"
                data-course-id={course.id || ""}
              >
                <div className="course-meta">
                  <span className="course-tag">{category}</span>
                  {isEnrolled && <span className="badge badge-published">Enrolled</span>}
                  {isRevoked && <span className="badge badge-draft">Access Revoked</span>}
                </div>
                <h2>{title}</h2>
                <p className="course-description">{description}</p>
                <p className="video-count-label">
                  Published Videos: <strong>{course.publishedVideoCount || 0}</strong>
                </p>
                <div className="actions" style={{ marginTop: "auto" }}>
                  <Link
                    to={`/course-details?id=${courseId}`}
                    className="button secondary course-link"
                    aria-label={`View details for ${course.id || ""}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate(`/course-details?id=${courseId}`);
                      }
                    }}
                  >
                    View Details
                  </Link>
                  {isEnrolled ? (
                    <button type="button" className="button" disabled>
                      Enrolled
                    </button>
                  ) : isRevoked ? (
                    <button type="button" className="button secondary" disabled>
                      Access Revoked
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button"
                      disabled={enrollingId === course.id}
                      onClick={() => handleEnroll(course)}
                    >
                      {enrollingId === course.id ? "Enrolling..." : "Enroll"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
