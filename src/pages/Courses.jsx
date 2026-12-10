import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../api/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import CourseShelf from "../components/CourseShelf.jsx";
import CourseCatalog from "../components/CourseCatalog.jsx";
import LoadingState from "../components/LoadingState.jsx";
import CountUp from "../components/CountUp.jsx";
import "../styles/archive.css";

// Renders the browse courses page with 3D book shelf and searchable catalog.
export default function Courses() {
  const { currentUser, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [enrollmentsByCourse, setEnrollmentsByCourse] = useState({});
  const [sortDirection, setSortDirection] = useState("az");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [enrollingId, setEnrollingId] = useState(null);
  const [enrollFeedback, setEnrollFeedback] = useState({ type: "", text: "" });

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (selectedCategory !== "all") params.set("category", selectedCategory);
      const qs = params.toString();

      const allCourses = await apiGet(`/courses${qs ? `?${qs}` : ""}`);
      if (!Array.isArray(allCourses)) {
        throw new Error("Unable to load courses from the archive.");
      }
      const published = allCourses.filter(
        (course) => course && course.status === "published"
      );
      setCourses(published);

      // Keep full list of discovered categories when showing all
      if (!searchQuery.trim() && selectedCategory === "all") {
        const cats = Array.from(
          new Set(published.map((c) => c.category).filter(Boolean))
        ).sort();
        setAllCategories(cats);
      }
    } catch (err) {
      setError(err.message || "Something went wrong while loading courses.");
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory]);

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

  // Enrolls the student directly from the catalog grid and updates enrollment state.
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
    <main className="archive-page">
      {/* Editorial Introduction */}
      <header className="archive-intro">
        <div>
          <span className="archive-eyebrow">LearnFlow · Course Library</span>
          <h1 className="archive-title">
            A library of ideas. A world of knowledge.
          </h1>
          <p className="archive-subtitle">
            Explore thoughtfully created courses and discover something worth learning.
          </p>
        </div>

        <div className="archive-intro-meta" aria-label="Archive summary">
          <strong>{loading ? "—" : <CountUp to={sortedCourses.length} />}</strong>
          <span>{sortedCourses.length === 1 ? "Published Volume" : "Published Volumes"}</span>
        </div>
      </header>

      {enrollFeedback.text && (
        <div
          className={enrollFeedback.type === "error" ? "error-banner" : "success-message"}
          style={{ maxWidth: "1160px", margin: "1.25rem auto 0" }}
          role="status"
        >
          <p style={{ margin: 0 }}>{enrollFeedback.text}</p>
        </div>
      )}

      {error && (
        <div className="archive-error-state" role="alert">
          <h2 className="archive-error-title">Unable to reach the archive</h2>
          <p className="archive-empty-message">{error}</p>
          <button
            type="button"
            className="archive-retry-btn"
            onClick={fetchCourses}
          >
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <LoadingState message="Curating published volumes from the archive..." />
      ) : (
        <>
          {/* Interactive 3D Curved Archive Shelf */}
          <CourseShelf courses={sortedCourses} />

          {/* Conventional Course Catalog with SpotlightCards, Search, Filter & Enroll */}
          <CourseCatalog
            courses={sortedCourses}
            sortDirection={sortDirection}
            onSortChange={setSortDirection}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            availableCategories={allCategories}
            enrollmentsByCourse={enrollmentsByCourse}
            enrollingId={enrollingId}
            onEnroll={handleEnroll}
          />
        </>
      )}
    </main>
  );
}
