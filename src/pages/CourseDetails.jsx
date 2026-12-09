import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import VideoPlayer from "../components/VideoPlayer.jsx";
import CertificateModal from "../components/CertificateModal.jsx";
import CourseCover from "../components/CourseCover.jsx";
import BlurText from "../components/BlurText.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import LessonSummaryPanel from "../components/LessonSummaryPanel.jsx";
import StudentPracticeQuiz from "../components/StudentPracticeQuiz.jsx";

export default function CourseDetails() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser, isLoggedIn } = useAuth();

  const [course, setCourse] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [videos, setVideos] = useState([]);
  const [activeItem, setActiveItem] = useState(null);
  const [error, setError] = useState("");
  const [enrollStatus, setEnrollStatus] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [isUnenrolling, setIsUnenrolling] = useState(false);
  const [progress, setProgress] = useState({
    completedVideoIds: [],
    completedLessonIds: [],
    completedItemIds: [],
    lastWatchedVideoId: null,
    lastPositionSeconds: 0,
    totalPublishedItems: 0,
    totalPublishedVideos: 0,
    completionPercent: 0,
    isCompleted: false,
    certificate: null,
  });
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [togglingVideoId, setTogglingVideoId] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResults, setQuizResults] = useState({});
  const [submittingQuizId, setSubmittingQuizId] = useState(null);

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

  const fetchCourseCurriculum = useCallback(async () => {
    if (!selectedCourseId) return;
    const [lessonListRaw, videoListRaw, quizListRaw] = await Promise.all([
      apiGet(`/lessons/course/${encodeURIComponent(selectedCourseId)}`),
      apiGet(`/videos/course/${encodeURIComponent(selectedCourseId)}`),
      apiGet(`/quizzes/course/${encodeURIComponent(selectedCourseId)}`),
    ]);

    const lessonList = Array.isArray(lessonListRaw) ? lessonListRaw : [];
    const videoList = Array.isArray(videoListRaw) ? videoListRaw : [];
    const quizList = Array.isArray(quizListRaw) ? quizListRaw : [];
    setLessons(lessonList);
    setVideos(videoList);
    setQuizzes(quizList);

    const initialResults = {};
    quizList.forEach((qz) => {
      if (qz.latestAttempt) {
        initialResults[qz.id] = qz.latestAttempt;
      }
    });
    setQuizResults(initialResults);

    const unified =
      lessonList.length > 0
        ? lessonList.map((l) => ({
            kind: "lesson",
            id: l.id,
            moduleTitle: l.moduleTitle || "Module 1",
            title: l.title,
            type: l.type,
            content: l.content || "",
            video: l.videoId || null,
          }))
        : videoList.map((v) => ({
            kind: "video",
            id: v.id,
            moduleTitle: "Course Videos",
            title: v.title,
            type: "video",
            content: v.description || "",
            video: v,
          }));

    if (unified.length > 0) {
      const matched = requestedVideoId
        ? unified.find(
            (item) =>
              String(item.id) === String(requestedVideoId) ||
              (item.video && String(item.video.id) === String(requestedVideoId))
          )
        : null;
      setActiveItem(matched || unified[0]);
    } else {
      setActiveItem(null);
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
        await fetchCourseCurriculum();
      }
      setLoading(false);
    }

    fetchCourseDetails();
  }, [selectedCourseId, fetchCourseCurriculum]);

  useEffect(() => {
    fetchEnrollment();
  }, [fetchEnrollment]);

  const fetchProgress = useCallback(async () => {
    if (!isLoggedIn || currentUser?.role !== "student" || !selectedCourseId) return;
    const data = await apiGet(`/progress/course/${encodeURIComponent(selectedCourseId)}`);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      setProgress({
        completedVideoIds: Array.isArray(data.completedVideoIds) ? data.completedVideoIds : [],
        completedLessonIds: Array.isArray(data.completedLessonIds) ? data.completedLessonIds : [],
        completedItemIds: Array.isArray(data.completedItemIds) ? data.completedItemIds : [],
        lastWatchedVideoId: data.lastWatchedVideoId || null,
        lastPositionSeconds: data.lastPositionSeconds || 0,
        totalPublishedItems: data.totalPublishedItems || 0,
        totalPublishedVideos: data.totalPublishedVideos || 0,
        completionPercent: data.completionPercent || 0,
        isCompleted: Boolean(data.isCompleted),
        certificate: data.certificate || null,
      });
    }
  }, [isLoggedIn, currentUser, selectedCourseId]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const handleUnenroll = async () => {
    if (!course?.id) return;
    if (!window.confirm(`Unenroll from "${course.title}"?`)) return;

    setIsUnenrolling(true);
    const ok = await apiDelete(`/courses/${course.id}/enroll`);
    setIsUnenrolling(false);

    if (!ok) {
      setEnrollStatus({ type: "error", text: "Unable to unenroll right now." });
      return;
    }

    setEnrollment(null);
    setEnrollStatus({ type: "success", text: `You have unenrolled from "${course.title}".` });
  };

  const handleToggleItemComplete = async (item, completed = true) => {
    if (!isLoggedIn || currentUser?.role !== "student" || !course?.id || !item) return;
    setTogglingVideoId(item.id);
    const endpoint =
      item.kind === "lesson"
        ? `/progress/course/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(item.id)}/complete`
        : `/progress/course/${encodeURIComponent(course.id)}/videos/${encodeURIComponent(item.id)}/complete`;

    const data = await apiPost(endpoint, { completed });
    setTogglingVideoId(null);

    if (data && typeof data === "object") {
      setProgress({
        completedVideoIds: Array.isArray(data.completedVideoIds) ? data.completedVideoIds : [],
        completedLessonIds: Array.isArray(data.completedLessonIds) ? data.completedLessonIds : [],
        completedItemIds: Array.isArray(data.completedItemIds) ? data.completedItemIds : [],
        lastWatchedVideoId: data.lastWatchedVideoId || null,
        lastPositionSeconds: data.lastPositionSeconds || 0,
        totalPublishedItems: data.totalPublishedItems || 0,
        totalPublishedVideos: data.totalPublishedVideos || 0,
        completionPercent: data.completionPercent || 0,
        isCompleted: Boolean(data.isCompleted),
        certificate: data.certificate || null,
      });
    }
  };

  const handleSaveTimestamp = async (seconds) => {
    const vidId = activeItem?.video?.id;
    if (!isLoggedIn || currentUser?.role !== "student" || !course?.id || !vidId) return;
    await apiPatch(
      `/progress/course/${encodeURIComponent(course.id)}/videos/${encodeURIComponent(vidId)}/timestamp`,
      { positionSeconds: seconds }
    );
  };

  const handleOpenCertificate = async () => {
    if (progress.certificate) {
      setShowCertificateModal(true);
      return;
    }
    if (!course?.id) return;
    const cert = await apiPost(`/certificates/course/${encodeURIComponent(course.id)}`, {});
    if (cert && cert.certificateId) {
      setProgress((prev) => ({ ...prev, certificate: cert }));
      setShowCertificateModal(true);
    } else {
      setEnrollStatus({
        type: "error",
        text: cert?.message || "Complete all lessons to claim your certificate.",
      });
    }
  };

  const handleSelectQuizOption = (quizId, qIdx, optIdx) => {
    setQuizAnswers((prev) => ({
      ...prev,
      [quizId]: {
        ...(prev[quizId] || {}),
        [qIdx]: optIdx,
      },
    }));
  };

  const handleSubmitQuiz = async (quiz) => {
    if (!quiz?.id) return;
    const answersObj = quizAnswers[quiz.id] || {};
    const answersArr = (quiz.questions || []).map((_, idx) =>
      answersObj[idx] !== undefined ? answersObj[idx] : -1
    );

    setSubmittingQuizId(quiz.id);
    const res = await apiPost(`/quizzes/${encodeURIComponent(quiz.id)}/attempt`, {
      answers: answersArr,
    });
    setSubmittingQuizId(null);

    if (res && Array.isArray(res.results)) {
      setQuizResults((prev) => ({ ...prev, [quiz.id]: res }));
    }
  };

  const handleRetakeQuiz = (quizId) => {
    setQuizResults((prev) => {
      const next = { ...prev };
      delete next[quizId];
      return next;
    });
    setQuizAnswers((prev) => ({ ...prev, [quizId]: {} }));
  };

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

  const curriculumItems =
    lessons.length > 0
      ? lessons.map((l) => ({
          kind: "lesson",
          id: l.id,
          moduleTitle: l.moduleTitle || "Module 1",
          title: l.title,
          type: l.type,
          content: l.content || "",
          video: l.videoId || null,
        }))
      : videos.map((v) => ({
          kind: "video",
          id: v.id,
          moduleTitle: "Course Videos",
          title: v.title,
          type: "video",
          content: v.description || "",
          video: v,
        }));

  const activeIndex = activeItem
    ? curriculumItems.findIndex((item) => String(item.id) === String(activeItem.id))
    : -1;
  const hasPrevious = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < curriculumItems.length - 1;

  // Group curriculum items by moduleTitle for Coursera-style sidebar
  const groupedModules = curriculumItems.reduce((acc, item) => {
    const key = item.moduleTitle || "Module 1";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <main className="page-shell course-workspace-shell">
      <section className="course-masthead" id="courseDetailCard">
        <SilkBackground speed={1.05} baseColor="#111626" silkColor="#244BFF" highlightColor="#7CA2FF" />
        <div className="course-masthead-inner">
          <div className="course-hero-editorial">
            {!loading && !error && course && (
              <div className="course-hero-cover-wrap">
                <CourseCover
                  title={titleText}
                  category={categoryText}
                />
              </div>
            )}
            <div className="course-hero-top" style={{ flex: 1 }}>
              <div>
                <div className="pulse-beacon-pill is-dark" style={{ marginBottom: "0.65rem" }}>
                  <span className="pulse-beacon-ring" aria-hidden="true" />
                  <span>LIVE CURRICULUM ARCHIVE</span>
                </div>
                <div className="course-meta" style={{ marginBottom: "0.75rem" }}>
                  <span className="course-tag masthead-tag">{categoryText}</span>
                  {isEnrolled && <span className="badge badge-published">Enrolled · Active Access</span>}
                  {isRevoked && <span className="badge badge-draft">Access Revoked</span>}
                  {!loading && !error && (
                    <span className="badge masthead-count-pill">
                      {curriculumItems.length} {curriculumItems.length === 1 ? "Lesson" : "Lessons"}
                    </span>
                  )}
                </div>
                <BlurText
                  as="h1"
                  id="courseTitle"
                  text={titleText}
                  className="masthead-title"
                />
                <p id="courseDescription" className="masthead-desc">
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
            {!loading && !error && isEnrolled && currentUser?.role === "student" && (
              <>
                {progress.isCompleted && (course?.isContentComplete || progress.isCourseContentComplete) && (
                  <button
                    type="button"
                    className="button"
                    onClick={handleOpenCertificate}
                  >
                    View Verified Certificate
                  </button>
                )}
                <button
                  type="button"
                  className="button danger-btn"
                  disabled={isUnenrolling}
                  onClick={handleUnenroll}
                >
                  {isUnenrolling ? "Unenrolling..." : "Unenroll"}
                </button>
              </>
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
        </div>
      </section>

      {!loading && !error && (
        <section className="panel-card" style={{ marginTop: "1.5rem" }} aria-labelledby="courseVideosHeading">
          <div className="section-header-row" style={{ marginBottom: "1rem" }}>
            <div>
              <p className="eyebrow">Course Curriculum</p>
              <h2 id="courseVideosHeading" style={{ margin: 0 }}>
                Published Lessons ({curriculumItems.length})
              </h2>
            </div>

            {isEnrolled && currentUser?.role === "student" && curriculumItems.length > 0 && (
              <div className="course-progress-summary">
                <div className="course-progress-meta">
                  <span>
                    Progress:{" "}
                    <strong>
                      {progress.completedItemIds.length} / {curriculumItems.length} lessons
                    </strong>{" "}
                    ({progress.completionPercent}%)
                  </span>
                  {progress.isCompleted && (course?.isContentComplete || progress.isCourseContentComplete) && (
                    <button
                      type="button"
                      className="button"
                      style={{ padding: "0.35rem 0.75rem", fontSize: "0.82rem" }}
                      onClick={handleOpenCertificate}
                    >
                      Claim / View Certificate
                    </button>
                  )}
                </div>
                <div className="course-progress-track" aria-label="Course completion progress">
                  <div
                    className="course-progress-fill"
                    style={{ width: `${progress.completionPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {curriculumItems.length === 0 ? (
            <div className="empty-state">
              <p>No lessons or videos have been published in this course yet.</p>
            </div>
          ) : !canWatchVideos ? (
            <div>
              <div className="info-banner" role="status">
                {isRevoked
                  ? "Your access to this course was revoked by an administrator. Contact support to restore access."
                  : "Enroll in this course to unlock and access all readings and video lessons."}
              </div>
              <ul className="video-playlist">
                {curriculumItems.map((item, idx) => (
                  <li key={item.id} className="video-playlist-item locked">
                    <span>
                      <strong className="lesson-num">{String(idx + 1).padStart(2, "0")}</strong>{" "}
                      <span className="badge badge-draft" style={{ marginRight: "0.4rem" }}>
                        {item.type === "video" ? "Video" : "Reading"}
                      </span>
                      {item.title}
                    </span>
                    <span className="badge badge-draft">Locked</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="course-video-layout">
              <div>
                {activeItem?.type === "text" ? (
                  <article className="reading-lesson-card">
                    <div className="reading-lesson-header">
                      <p className="eyebrow">{activeItem.moduleTitle}</p>
                      <h3 className="reading-lesson-title">{activeItem.title}</h3>
                    </div>
                    <div className="reading-lesson-body">{activeItem.content}</div>
                    {activeItem.kind === "lesson" && (
                      <LessonSummaryPanel key={activeItem.id} lessonId={activeItem.id} />
                    )}
                    <div className="reading-lesson-footer">
                      <div className="actions" style={{ marginTop: 0 }}>
                        <button
                          type="button"
                          className="button secondary"
                          disabled={!hasPrevious}
                          onClick={() => hasPrevious && setActiveItem(curriculumItems[activeIndex - 1])}
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          className="button secondary"
                          disabled={!hasNext}
                          onClick={() => hasNext && setActiveItem(curriculumItems[activeIndex + 1])}
                        >
                          Next
                        </button>
                      </div>
                      {isEnrolled && currentUser?.role === "student" && (
                        <button
                          type="button"
                          className="button"
                          disabled={togglingVideoId === activeItem.id}
                          onClick={() =>
                            handleToggleItemComplete(
                              activeItem,
                              !progress.completedItemIds.includes(String(activeItem.id))
                            )
                          }
                        >
                          {progress.completedItemIds.includes(String(activeItem.id))
                            ? "✓ Completed (Undo)"
                            : "Mark Reading Complete"}
                        </button>
                      )}
                    </div>
                  </article>
                ) : (
                  <>
                    <VideoPlayer
                      video={activeItem?.video}
                      lessonLabel={
                        activeIndex >= 0
                          ? `${activeItem?.moduleTitle} · Lesson ${activeIndex + 1} of ${curriculumItems.length}`
                          : "Now Playing"
                      }
                      hasPrevious={hasPrevious}
                      hasNext={hasNext}
                      initialTime={
                        activeItem?.video &&
                        String(progress.lastWatchedVideoId) === String(activeItem.video.id)
                          ? progress.lastPositionSeconds
                          : 0
                      }
                      onTimeProgress={handleSaveTimestamp}
                      onEnded={() => activeItem && handleToggleItemComplete(activeItem, true)}
                      onPrevious={() => hasPrevious && setActiveItem(curriculumItems[activeIndex - 1])}
                      onNext={() => hasNext && setActiveItem(curriculumItems[activeIndex + 1])}
                    />
                    {activeItem?.content && (
                      <div className="panel-card" style={{ marginTop: "1rem" }}>
                        <p className="eyebrow">Lesson Notes</p>
                        <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{activeItem.content}</p>
                      </div>
                    )}
                    {activeItem?.kind === "lesson" && (
                      <LessonSummaryPanel key={activeItem.id} lessonId={activeItem.id} />
                    )}
                  </>
                )}
              </div>

              <aside className="video-playlist-panel" aria-label="Course Curriculum">
                <div className="playlist-panel-header">
                  <h3 style={{ margin: 0, fontSize: "1rem" }}>Course Syllabus</h3>
                  <span className="placeholder-text" style={{ fontSize: "0.82rem" }}>
                    {curriculumItems.length} {curriculumItems.length === 1 ? "item" : "items"}
                  </span>
                </div>

                {Object.entries(groupedModules).map(([moduleName, moduleItems]) => (
                  <div key={moduleName} style={{ marginBottom: "1rem" }}>
                    <p className="module-group-heading">{moduleName}</p>
                    <ul className="video-playlist">
                      {moduleItems.map((item) => {
                        const globalIdx = curriculumItems.findIndex(
                          (x) => String(x.id) === String(item.id)
                        );
                        const isActive = activeItem && String(activeItem.id) === String(item.id);
                        const isDone = progress.completedItemIds.includes(String(item.id));
                        return (
                          <li key={item.id} className="video-playlist-row">
                            <button
                              type="button"
                              className={`video-playlist-btn ${isActive ? "active" : ""}`}
                              onClick={() => setActiveItem(item)}
                            >
                              <span className="playlist-btn-title">
                                <span className="lesson-num">
                                  {String(globalIdx + 1).padStart(2, "0")}
                                </span>
                                <span>{item.title}</span>
                              </span>
                              <span className={`badge ${isActive ? "badge-published" : "badge-draft"}`}>
                                {item.type === "video" ? "Video" : "Reading"}
                              </span>
                            </button>
                            {isEnrolled && currentUser?.role === "student" && (
                              <button
                                type="button"
                                className={`lesson-complete-btn ${isDone ? "is-done" : ""}`}
                                disabled={togglingVideoId === item.id}
                                onClick={() => handleToggleItemComplete(item, !isDone)}
                              >
                                {isDone ? "✓ Completed" : "Mark Complete"}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}

                {!(course?.isContentComplete || progress.isCourseContentComplete) && (
                  <div
                    className="info-banner"
                    style={{ marginTop: "0.75rem", marginBottom: 0, fontSize: "0.84rem" }}
                    role="status"
                  >
                    <strong>More content coming soon:</strong> The instructor is still adding
                    upcoming weeks/modules to this course. Your Verified Certificate will unlock
                    once the course is marked complete.
                  </div>
                )}
              </aside>
            </div>
          )}
        </section>
      )}

      {/* COURSE QUIZZES (TITLE + TIME LIMIT -> OPENS FULLSCREEN QUIZ PAGE) */}
      {!loading && !error && canWatchVideos && quizzes.length > 0 && (
        <section className="panel-card" style={{ marginTop: "1.5rem" }} aria-labelledby="courseQuizzesHeading">
          <p className="eyebrow">Practice &amp; Assessment</p>
          <h2 id="courseQuizzesHeading" style={{ marginTop: 0 }}>
            Course Quizzes ({quizzes.length})
          </h2>

          <div className="course-list">
            {quizzes.map((quiz) => {
              const result = quizResults[quiz.id];
              return (
                <SpotlightCard
                  key={quiz.id}
                  as="article"
                  theme="light"
                  spotlightColor="#1F3FB0"
                  intensity={0.08}
                  borderGlow={0.5}
                  className="quiz-summary-row"
                >
                  <div className="quiz-summary-row-inner">
                    <div>
                      <span className="badge badge-draft" style={{ marginRight: "0.5rem" }}>
                        {quiz.moduleTitle || "Module 1"}
                      </span>
                      <strong style={{ fontSize: "1.05rem" }}>{quiz.title}</strong>
                      <p className="placeholder-text" style={{ margin: "0.3rem 0 0", fontSize: "0.86rem" }}>
                        {quiz.questions?.length || 0}{" "}
                        {quiz.questions?.length === 1 ? "Question" : "Questions"} · Time Limit:{" "}
                        <strong>{quiz.timeLimitMinutes || 10} min</strong>
                        {result && (
                          <>
                            {" "}
                            · Last Score:{" "}
                            <strong>
                              {result.score}/{result.totalQuestions} ({result.percentage}%)
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    <Link
                      to={`/quiz/${encodeURIComponent(quiz.id)}`}
                      className="button"
                      style={{ textDecoration: "none" }}
                    >
                      {result ? "Retake Quiz →" : "Start Quiz →"}
                    </Link>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </section>
      )}

      {!loading && !error && currentUser?.role === "student" && isEnrolled && lessons.length > 0 && (
        <StudentPracticeQuiz courseId={course?.id || selectedCourseId} lessons={lessons} />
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

      {showCertificateModal && progress.certificate && (
        <CertificateModal
          certificate={progress.certificate}
          onClose={() => setShowCertificateModal(false)}
        />
      )}
    </main>
  );
}

