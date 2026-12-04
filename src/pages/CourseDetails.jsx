import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { apiGet, apiPost } from "../api/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import VideoPlayer from "../components/VideoPlayer.jsx";

export default function CourseDetails() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser, isLoggedIn } = useAuth();

  const [course, setCourse] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [videos, setVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [error, setError] = useState("");
  const [enrollStatus, setEnrollStatus] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);
  const [isEnrolling, setIsEnrolling] = useState(false);

  const selectedCourseId = searchParams.get("id") ? decodeURIComponent(searchParams.get("id")) : "";
  const requestedVideoId = searchParams.get("video") ? decodeURIComponent(searchParams.get("video")) : "";

  const fetchEnrollment = useCallback(async () => {
    if (!isLoggedIn || currentUser?.role !== "student" || !selectedCourseId) {
      setEnrollment(null);
      return;
    }
    const list = await apiGet("/courses/my-enrollments");
    const found = (Array.isArray(list) ? list : []).find((item) => {
      const cId = item?.courseId?.id || item?.courseId?._id || item?.courseId;
      return String(cId) === String(selectedCourseId);
    });
    setEnrollment(found || null);
  }, [isLoggedIn, currentUser, selectedCourseId]);

  const fetchCourseVideos = useCallback(async () => {
    if (!selectedCourseId) return;
    const list = await apiGet(`/videos/course/${encodeURIComponent(selectedCourseId)}`);
    const videoList = Array.isArray(list) ? list : [];
    setVideos(videoList);

    if (videoList.length > 0) {
      const matched = requestedVideoId
        ? videoList.find((v) => String(v.id) === String(requestedVideoId))
        : null;
      setActiveVideo(matched || videoList[0]);
    } else {
      setActiveVideo(null);
    }
  }, [selectedCourseId, requestedVideoId]);

  useEffect(() => {
    async function fetchCourseDetails() {
      if (!selectedCourseId) {
        setError("No course was selected.");
        setLoading(false);
        return;
      }

      setLoading(true);
      const courses = await apiGet("/courses");
      const foundCourse = (Array.isArray(courses) ? courses : []).find(
        (item) => item && String(item.id) === String(selectedCourseId) && item.status === "published"
      );

      if (!foundCourse) {
        setError("The selected course is unavailable or has not been published.");
        setCourse(null);
      } else {
        setCourse(foundCourse);
        setError("");
        await fetchCourseVideos();
      }
      setLoading(false);
    }

    fetchCourseDetails();
  }, [selectedCourseId, fetchCourseVideos]);

  useEffect(() => {
    fetchEnrollment();
  }, [fetchEnrollment]);

  const handleEnroll = async () => {
    if (!isLoggedIn) {
      navigate("/login");
      return;
    }

    if (currentUser?.role !== "student") {
      setEnrollStatus({ type: "error", text: "Only student accounts can enroll in courses." });
      return;
    }

    if (!course?.id) return;

    setIsEnrolling(true);
    setEnrollStatus({ type: "", text: "" });
    const res = await apiPost(`/courses/${course.id}/enroll`, {});
    setIsEnrolling(false);

    if (!res || !res.id) {
      setEnrollStatus({ type: "error", text: res?.message || "Unable to enroll in this course." });
      return;
    }

    setEnrollStatus({ type: "success", text: `You are now enrolled in "${course.title}"!` });
    await fetchEnrollment();
  };

  const titleText = loading
    ? "Loading course..."
    : error
    ? "Course not found"
    : course?.title || "Untitled Course";

  const categoryText = loading ? "-" : error ? "-" : course?.category || "General";
  const descriptionText = loading
    ? "Loading description..."
    : error
    ? "The requested course could not be loaded."
    : course?.description || "No description available.";

  const isEnrolled = Boolean(enrollment && enrollment.hasAccess);
  const isRevoked = Boolean(enrollment && !enrollment.hasAccess);
  const canWatchVideos =
    Boolean(course) &&
    (isEnrolled ||
      currentUser?.role === "admin" ||
      (currentUser?.role === "instructor" &&
        String(course.instructorId) === String(currentUser.id)));

  const activeIndex = activeVideo
    ? videos.findIndex((v) => String(v.id) === String(activeVideo.id))
    : -1;
  const hasPrevious = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < videos.length - 1;

  return (
    <main className="page-shell course-workspace-shell">
      <section className="panel-card course-hero-card" id="courseDetailCard">
        <div className="course-hero-top">
          <div>
            <div className="course-meta" style={{ marginBottom: "0.75rem" }}>
              <span className="course-tag">{categoryText}</span>
              {isEnrolled && <span className="badge badge-published">Enrolled · Active Access</span>}
              {isRevoked && <span className="badge badge-draft">Access Revoked</span>}
              {!loading && !error && (
                <span className="badge badge-draft">
                  {videos.length} {videos.length === 1 ? "Lesson" : "Lessons"}
                </span>
              )}
            </div>
            <h1 id="courseTitle" style={{ marginBottom: "0.5rem" }}>
              {titleText}
            </h1>
            <p id="courseDescription" className="course-hero-desc">
              {descriptionText}
            </p>
          </div>

          <div className="actions" style={{ marginTop: 0 }}>
            {!loading && !error && !isEnrolled && !isRevoked && (
              <button
                type="button"
                className="button"
                disabled={isEnrolling}
                onClick={handleEnroll}
              >
                {isEnrolling ? "Enrolling..." : "Enroll"}
              </button>
            )}
            {isLoggedIn && currentUser?.role === "student" && (
              <Link to="/" className="button secondary" style={{ textDecoration: "none" }}>
                My Home
              </Link>
            )}
            <button
              type="button"
              className="button secondary"
              id="backToCoursesButton"
              onClick={() => navigate("/courses")}
            >
              Browse Courses
            </button>
          </div>
        </div>

        {enrollStatus.text && (
          <div
            className={enrollStatus.type === "error" ? "error-banner" : "success-message"}
            style={{ marginTop: "1rem", marginBottom: 0 }}
            role="status"
          >
            <p style={{ margin: 0 }}>{enrollStatus.text}</p>
          </div>
        )}
      </section>

      {!loading && !error && (
        <section className="panel-card" style={{ marginTop: "1.5rem" }} aria-labelledby="courseVideosHeading">
          <div className="section-header-row" style={{ marginBottom: "1rem" }}>
            <div>
              <p className="eyebrow">Course Curriculum</p>
              <h2 id="courseVideosHeading" style={{ margin: 0 }}>
                Published Lessons ({videos.length})
              </h2>
            </div>
          </div>

          {videos.length === 0 ? (
            <div className="empty-state">
              <p>No videos have been published in this course yet.</p>
            </div>
          ) : !canWatchVideos ? (
            <div>
              <div className="info-banner" role="status">
                {isRevoked
                  ? "Your access to this course was revoked by an administrator. Contact support to restore access."
                  : "Enroll in this course to unlock and watch all published lessons."}
              </div>
              <ul className="video-playlist">
                {videos.map((v, idx) => (
                  <li key={v.id} className="video-playlist-item locked">
                    <span>
                      <strong className="lesson-num">{String(idx + 1).padStart(2, "0")}</strong> {v.title}
                    </span>
                    <span className="badge badge-draft">Locked</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="course-video-layout">
              <VideoPlayer
                video={activeVideo}
                lessonLabel={
                  activeIndex >= 0
                    ? `Lesson ${activeIndex + 1} of ${videos.length}`
                    : "Now Playing"
                }
                hasPrevious={hasPrevious}
                hasNext={hasNext}
                onPrevious={() => hasPrevious && setActiveVideo(videos[activeIndex - 1])}
                onNext={() => hasNext && setActiveVideo(videos[activeIndex + 1])}
              />

              <aside className="video-playlist-panel" aria-label="Course Playlist">
                <div className="playlist-panel-header">
                  <h3 style={{ margin: 0, fontSize: "1rem" }}>Course Playlist</h3>
                  <span className="placeholder-text" style={{ fontSize: "0.82rem" }}>
                    {videos.length} {videos.length === 1 ? "video" : "videos"}
                  </span>
                </div>
                <ul className="video-playlist">
                  {videos.map((v, idx) => {
                    const isActive = activeVideo && String(activeVideo.id) === String(v.id);
                    return (
                      <li key={v.id}>
                        <button
                          type="button"
                          className={`video-playlist-btn ${isActive ? "active" : ""}`}
                          onClick={() => setActiveVideo(v)}
                        >
                          <span className="playlist-btn-title">
                            <span className="lesson-num">{String(idx + 1).padStart(2, "0")}</span>
                            <span>{v.title}</span>
                          </span>
                          <span className={`badge ${isActive ? "badge-published" : "badge-draft"}`}>
                            {isActive ? "Playing" : "Watch"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>
            </div>
          )}
        </section>
      )}

      <p
        id="courseError"
        className={`success-message ${error ? "" : "hidden"}`}
        role="alert"
        style={{
          borderColor: "#fca5a5",
          backgroundColor: "#fef2f2",
          color: "#991b1b",
          maxWidth: "540px",
          margin: "1.5rem auto 0",
        }}
      >
        {error}
      </p>
    </main>
  );
}
