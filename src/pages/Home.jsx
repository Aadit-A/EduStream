import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiGet } from "../api/api.js";
import VideoPlayer from "../components/VideoPlayer.jsx";

export default function Home() {
  const { currentUser, isLoggedIn, logout, loading } = useAuth();
  const navigate = useNavigate();

  const [enrollments, setEnrollments] = useState([]);
  const [videos, setVideos] = useState([]);
  const [selectedCourseFilter, setSelectedCourseFilter] = useState("all");
  const [activeVideo, setActiveVideo] = useState(null);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);

  useEffect(() => {
    if (!loading && !isLoggedIn) {
      navigate("/login");
    }
  }, [isLoggedIn, loading, navigate]);

  const fetchStudentDashboard = useCallback(async () => {
    if (!currentUser || currentUser.role !== "student") return;
    setIsLoadingDashboard(true);
    const [myEnrollments, myVideos] = await Promise.all([
      apiGet("/courses/my-enrollments"),
      apiGet("/videos/my-feed"),
    ]);
    setEnrollments(Array.isArray(myEnrollments) ? myEnrollments : []);
    setVideos(Array.isArray(myVideos) ? myVideos : []);
    setIsLoadingDashboard(false);
  }, [currentUser]);

  useEffect(() => {
    if (currentUser?.role === "student") {
      fetchStudentDashboard();
    }
  }, [currentUser, fetchStudentDashboard]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  if (loading || !currentUser) {
    return (
      <main className="page-shell">
        <p className="placeholder-text">Loading session...</p>
      </main>
    );
  }

  const publishedEnrollments = enrollments.filter(
    (e) => e.courseId && e.courseId.status === "published"
  );

  const filteredVideos = videos.filter((v) => {
    if (selectedCourseFilter === "all") return true;
    const cId = v.courseId?.id || v.courseId?._id || v.courseId;
    return String(cId) === String(selectedCourseFilter);
  });

  if (currentUser.role !== "student") {
    return (
      <main className="page-shell" id="protectedDashboard">
        <section className="intro-card">
          <p className="eyebrow">Authenticated area</p>
          <h1 id="welcomeMessage">Welcome, {currentUser.name}</h1>
          <p id="roleMessage">Role: {currentUser.role}</p>
          <p id="sessionStatusText">Logged in: Yes</p>

          <div className="actions" style={{ marginTop: "1.5rem" }}>
            {currentUser.role === "admin" ? (
              <Link to="/admin" className="button" style={{ textDecoration: "none" }}>
                Go to Admin Panel
              </Link>
            ) : (
              <Link to="/instructor" className="button" style={{ textDecoration: "none" }}>
                Go to Instructor Panel
              </Link>
            )}
            <button
              type="button"
              className="button secondary"
              id="logoutButton"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell home-shell" id="protectedDashboard">
      <section className="panel-card home-header-card">
        <div>
          <p className="eyebrow">Student Dashboard</p>
          <h1 id="welcomeMessage" style={{ marginBottom: "0.35rem" }}>
            Welcome, {currentUser.name}
          </h1>
          <p id="roleMessage" className="placeholder-text" style={{ margin: 0 }}>
            Role: {currentUser.role} · Enrolled Courses: {publishedEnrollments.length} · Published Videos: {videos.length}
          </p>
        </div>
        <div className="actions" style={{ marginTop: 0 }}>
          <Link to="/courses" className="button" style={{ textDecoration: "none" }}>
            Browse All Courses
          </Link>
          <button
            type="button"
            className="button secondary"
            id="logoutButton"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </section>

      {/* SECTION 1: MY ENROLLED COURSES */}
      <section className="dashboard-section" aria-labelledby="enrolledCoursesHeading">
        <div className="section-header-row">
          <div>
            <p className="eyebrow">My Learning</p>
            <h2 id="enrolledCoursesHeading" style={{ margin: 0 }}>
              My Enrolled Courses ({publishedEnrollments.length})
            </h2>
          </div>
          <Link to="/courses" className="button secondary" style={{ textDecoration: "none" }}>
            Explore More Courses
          </Link>
        </div>

        {isLoadingDashboard ? (
          <div className="empty-state">
            <p>Loading your enrolled courses...</p>
          </div>
        ) : publishedEnrollments.length === 0 ? (
          <div className="empty-state">
            <p>You have not enrolled in any published courses yet.</p>
            <Link to="/courses" className="button" style={{ marginTop: "1rem", textDecoration: "none" }}>
              Browse Published Courses
            </Link>
          </div>
        ) : (
          <div className="courses-grid">
            {publishedEnrollments.map((enrollment) => {
              const course = enrollment.courseId;
              const courseUrl = `/course-details?id=${encodeURIComponent(course.id)}`;
              return (
                <article key={enrollment.id} className="course-card">
                  <div className="course-meta">
                    <span className="course-tag">{course.category || "General"}</span>
                    <span
                      className={`badge ${
                        enrollment.hasAccess ? "badge-published" : "badge-draft"
                      }`}
                    >
                      {enrollment.hasAccess ? "Active Access" : "Access Revoked"}
                    </span>
                  </div>
                  <h3>{course.title}</h3>
                  <p className="course-description">
                    {course.description || "No description available."}
                  </p>
                  <p className="video-count-label">
                    Published Videos: <strong>{course.publishedVideoCount || 0}</strong>
                  </p>
                  <div className="actions" style={{ marginTop: "auto" }}>
                    <Link to={courseUrl} className="button course-link" style={{ textDecoration: "none" }}>
                      Open Course Videos
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: PUBLISHED COURSE VIDEOS */}
      <section className="dashboard-section" aria-labelledby="publishedVideosHeading">
        <div className="section-header-row">
          <div>
            <p className="eyebrow">Video Library</p>
            <h2 id="publishedVideosHeading" style={{ margin: 0 }}>
              Published Course Videos ({filteredVideos.length})
            </h2>
          </div>
          <div className="sort-row" style={{ marginBottom: 0 }}>
            <label htmlFor="homeCourseFilter">Filter by course:</label>
            <select
              id="homeCourseFilter"
              value={selectedCourseFilter}
              onChange={(e) => setSelectedCourseFilter(e.target.value)}
            >
              <option value="all">All Enrolled Courses</option>
              {publishedEnrollments
                .filter((e) => e.hasAccess)
                .map((e) => (
                  <option key={e.courseId.id} value={e.courseId.id}>
                    {e.courseId.title}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {activeVideo && (
          <div className="home-inline-player">
            <div className="section-header-row" style={{ marginBottom: "0.75rem" }}>
              <span className="course-tag">
                Course: {activeVideo.courseId?.title || "Course Video"}
              </span>
              <button
                type="button"
                className="button secondary"
                onClick={() => setActiveVideo(null)}
              >
                Close Player
              </button>
            </div>
            <VideoPlayer video={activeVideo} />
          </div>
        )}

        {isLoadingDashboard ? (
          <div className="empty-state">
            <p>Loading published videos...</p>
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="empty-state">
            <p>No published videos available for your active enrolled courses yet.</p>
          </div>
        ) : (
          <div className="courses-grid">
            {filteredVideos.map((video) => {
              const courseId = video.courseId?.id || video.courseId?._id || video.courseId;
              const courseTitle = video.courseId?.title || "Enrolled Course";
              return (
                <article key={video.id} className="course-card">
                  <div className="course-meta">
                    <span className="course-tag">{courseTitle}</span>
                    <span className="badge badge-published">Published</span>
                  </div>
                  <h3>{video.title}</h3>
                  <p className="course-description">
                    {video.description || "Watch this lesson from your enrolled course."}
                  </p>
                  <div className="actions" style={{ marginTop: "auto" }}>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setActiveVideo(video)}
                    >
                      Watch Video
                    </button>
                    <Link
                      to={`/course-details?id=${encodeURIComponent(courseId)}&video=${encodeURIComponent(video.id)}`}
                      className="button secondary"
                      style={{ textDecoration: "none" }}
                    >
                      Course Page
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
