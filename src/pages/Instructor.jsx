import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiGet, apiPost, apiPatch, apiDelete, apiUpload } from "../api/api.js";
import BlurText from "../components/BlurText.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";
import CountUp from "../components/CountUp.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import AIQuizGenerator from "../components/AIQuizGenerator.jsx";

const CATEGORIES = [
  "Mathematics",
  "Science",
  "English Language",
  "History",
  "Geography",
  "Computer Science",
  "Physics",
  "Chemistry",
  "Biology",
  "Economics",
];

// Renders the instructor studio for authoring courses, content, videos, quizzes, and tracking students.
export default function Instructor() {
  const { currentUser, logout, loading } = useAuth();
  const navigate = useNavigate();

  // Active section: 'create', 'edit', 'publish', 'remove', or null
  const [activeSection, setActiveSection] = useState("create");
  const [courses, setCourses] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);

  // Form states
  const [createForm, setCreateForm] = useState({ title: "", category: "", desc: "" });
  const [selectedEditId, setSelectedEditId] = useState("");
  const [editForm, setEditForm] = useState({ title: "", category: "", desc: "" });

  // Timed notification messages
  const [messages, setMessages] = useState({
    createMsg: "",
    editMsg: "",
    publishMsg: "",
    removeMsg: "",
    uploadMsg: "",
    contentMsg: "",
    quizMsg: "",
    studentsMsg: "",
  });

  // Enrolled Students & Completion state
  const [studentsCourseId, setStudentsCourseId] = useState("");
  const [enrolledStudentsData, setEnrolledStudentsData] = useState({
    totalEnrolled: 0,
    students: [],
  });
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);

  // MCQ Quiz Builder state
  const [quizCourseId, setQuizCourseId] = useState("");
  const [quizForm, setQuizForm] = useState({
    moduleTitle: "Module 1",
    title: "",
    timeLimitMinutes: 10,
    isPublished: true,
    questions: [
      { prompt: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" },
    ],
  });
  const [courseQuizzes, setCourseQuizzes] = useState([]);
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(false);
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);

  // Course Content (Coursera-style Modules & Lessons) state
  const [contentCourseId, setContentCourseId] = useState("");
  const [lessonForm, setLessonForm] = useState({
    moduleTitle: "Module 1",
    title: "",
    type: "text",
    content: "",
    isPublished: true,
  });
  const [lessonVideoFile, setLessonVideoFile] = useState(null);
  const [isSavingLesson, setIsSavingLesson] = useState(false);
  const [courseLessons, setCourseLessons] = useState([]);
  const [isLoadingLessons, setIsLoadingLessons] = useState(false);

  // Video upload state
  const [uploadCourseId, setUploadCourseId] = useState("");
  const [videoForm, setVideoForm] = useState({
    title: "",
    description: "",
    isPublished: true,
  });
  const [videoFile, setVideoFile] = useState(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [courseVideos, setCourseVideos] = useState([]);
  const [isLoadingVideos, setIsLoadingVideos] = useState(false);

  // Displays a temporary feedback message in the specified instructor form section.
  const showMsg = (key, text) => {
    setMessages((prev) => ({ ...prev, [key]: text }));
    setTimeout(() => {
      setMessages((prev) => ({ ...prev, [key]: "" }));
    }, 3000);
  };

  // Auth enforcement
  useEffect(() => {
    if (!loading) {
      if (!currentUser || currentUser.role !== "instructor") {
        alert("Access denied.");
        navigate("/login");
      }
    }
  }, [currentUser, loading, navigate]);

  // Load instructor courses (strictly owned by current instructor)
  const fetchMyCourses = useCallback(async () => {
    if (!currentUser?.id) return;
    setIsLoadingCourses(true);
    const allCourses = await apiGet("/courses");
    const my = (Array.isArray(allCourses) ? allCourses : []).filter((c) => {
      if (!c) return false;
      const ownerId = c.instructorId?.id || c.instructorId?._id || c.instructorId;
      return String(ownerId) === String(currentUser.id);
    });
    setCourses(my);
    setIsLoadingCourses(false);
  }, [currentUser]);

  useEffect(() => {
    if (currentUser?.id) {
      fetchMyCourses();
    }
  }, [currentUser, fetchMyCourses]);

  // Section toggle
  const handleShowSection = (sectionName) => {
    setActiveSection(sectionName);
    if (sectionName === "edit") {
      setSelectedEditId("");
      setEditForm({ title: "", category: "", desc: "" });
    }
  };

  // ── CREATE COURSE ─────────────────────────────────────────
  const handleCreateCourse = async () => {
    const title = createForm.title.trim();
    const category = createForm.category;
    const desc = createForm.desc.trim();

    if (!title || !category) {
      showMsg("createMsg", "Please enter a title and category.");
      return;
    }

    const courseData = {
      instructorId: currentUser.id,
      title: title,
      category: category,
      description: desc,
      status: "draft",
    };

    const result = await apiPost("/courses", courseData);

    if (!result) {
      showMsg("createMsg", "Something went wrong, try again.");
      return;
    }

    setCreateForm({ title: "", category: "", desc: "" });
    showMsg("createMsg", "Course created as Draft!");
    await fetchMyCourses();
  };

  // ── EDIT COURSE ───────────────────────────────────────────
  const handleSelectCourseForEdit = (id) => {
    setSelectedEditId(id);
    if (!id) {
      setEditForm({ title: "", category: "", desc: "" });
      return;
    }
    const found = courses.find((c) => String(c.id) === String(id));
    if (found) {
      setEditForm({
        title: found.title || "",
        category: found.category || "",
        desc: found.description || "",
      });
    }
  };

  // Saves updated title, category, and description edits for a course.
  const handleSaveCourseEdit = async () => {
    const id = selectedEditId;
    const title = editForm.title.trim();
    const cat = editForm.category;
    const desc = editForm.desc.trim();

    if (!title || !cat) {
      showMsg("editMsg", "Title and category required.");
      return;
    }

    const result = await apiPatch(`/courses/${id}`, {
      title: title,
      category: cat,
      description: desc,
    });

    if (!result) {
      showMsg("editMsg", "Something went wrong, try again.");
      return;
    }

    showMsg("editMsg", "Course updated!");
    await fetchMyCourses();
  };

  // ── PUBLISH COURSE ─────────────────────────────────────────
  const handlePublishCourse = async (id) => {
    const result = await apiPatch(`/courses/${id}`, { status: "published" });

    if (!result) {
      showMsg("publishMsg", "Something went wrong, try again.");
      return;
    }

    showMsg("publishMsg", "Course published!");
    await fetchMyCourses();
  };

  // ── REMOVE COURSE ──────────────────────────────────────────
  const handleDeleteCourse = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;

    const ok = await apiDelete(`/courses/${id}`);

    if (!ok) {
      showMsg("removeMsg", "Something went wrong, try again.");
      return;
    }

    showMsg("removeMsg", `"${title}" deleted.`);
    await fetchMyCourses();
  };

  // ── VIDEO UPLOAD & MANAGEMENT ─────────────────────────────
  const fetchCourseVideosForInstructor = useCallback(async (courseId) => {
    if (!courseId) {
      setCourseVideos([]);
      return;
    }
    setIsLoadingVideos(true);
    const list = await apiGet(`/videos/course/${encodeURIComponent(courseId)}`);
    setCourseVideos(Array.isArray(list) ? list : []);
    setIsLoadingVideos(false);
  }, []);

  // Selects a course for video uploads and loads its uploaded video list.
  const handleSelectUploadCourse = async (courseId) => {
    setUploadCourseId(courseId);
    await fetchCourseVideosForInstructor(courseId);
  };

  // Uploads a standalone video file to the selected instructor course.
  const handleUploadVideo = async (e) => {
    e.preventDefault();
    if (!uploadCourseId) {
      showMsg("uploadMsg", "Please select a course first.");
      return;
    }
    if (!videoForm.title.trim() || videoForm.title.trim().length < 2) {
      showMsg("uploadMsg", "Video title must be at least 2 characters.");
      return;
    }
    if (!videoFile) {
      showMsg("uploadMsg", "Please choose a video file to upload.");
      return;
    }

    const formData = new FormData();
    formData.append("title", videoForm.title.trim());
    formData.append("description", videoForm.description.trim());
    formData.append("isPublished", String(videoForm.isPublished));
    formData.append("video", videoFile);

    setIsUploadingVideo(true);
    const res = await apiUpload(`/videos/course/${encodeURIComponent(uploadCourseId)}`, formData);
    setIsUploadingVideo(false);

    if (!res || !res.video) {
      showMsg("uploadMsg", res?.message || "Failed to upload video.");
      return;
    }

    const notifyNote =
      res.notifiedCount > 0
        ? ` (${res.notifiedCount} enrolled student${res.notifiedCount === 1 ? "" : "s"} notified)`
        : "";
    showMsg("uploadMsg", `Video "${res.video.title}" uploaded!${notifyNote}`);
    setVideoForm({ title: "", description: "", isPublished: true });
    setVideoFile(null);
    await fetchCourseVideosForInstructor(uploadCourseId);
  };

  // Toggles the published visibility of a course video.
  const handleToggleVideoPublish = async (video) => {
    const res = await apiPatch(`/videos/${video.id}`, {
      isPublished: !video.isPublished,
    });
    if (!res || !res.id) {
      showMsg("uploadMsg", res?.message || "Failed to update video status.");
      return;
    }
    showMsg(
      "uploadMsg",
      `"${res.title}" is now ${res.isPublished ? "published" : "draft"}.`
    );
    await fetchCourseVideosForInstructor(uploadCourseId);
  };

  // Deletes an uploaded course video after confirmation.
  const handleDeleteVideo = async (video) => {
    if (!window.confirm(`Delete video "${video.title}"?`)) return;
    const ok = await apiDelete(`/videos/${video.id}`);
    if (!ok) {
      showMsg("uploadMsg", "Failed to delete video.");
      return;
    }
    showMsg("uploadMsg", `Deleted video "${video.title}".`);
    await fetchCourseVideosForInstructor(uploadCourseId);
  };

  // ── COURSE CONTENT (TEXT + VIDEO LESSONS) ─────────────────
  const fetchCourseLessonsForInstructor = useCallback(async (courseId) => {
    if (!courseId) {
      setCourseLessons([]);
      return;
    }
    setIsLoadingLessons(true);
    const list = await apiGet(`/lessons/course/${encodeURIComponent(courseId)}`);
    setCourseLessons(Array.isArray(list) ? list : []);
    setIsLoadingLessons(false);
  }, []);

  // Selects a course in the content builder and loads its structured lessons.
  const handleSelectContentCourse = (courseId) => {
    setContentCourseId(courseId);
    fetchCourseLessonsForInstructor(courseId);
  };

  // Creates a new text reading or video lesson inside the selected course.
  const handleCreateLesson = async (e) => {
    e.preventDefault();
    if (!contentCourseId) {
      showMsg("contentMsg", "Please select a course first.");
      return;
    }
    if (!lessonForm.title.trim()) {
      showMsg("contentMsg", "Please enter a lesson title.");
      return;
    }
    if (lessonForm.type === "text" && !lessonForm.content.trim()) {
      showMsg("contentMsg", "Please enter reading content for this text lesson.");
      return;
    }
    if (lessonForm.type === "video" && !lessonVideoFile) {
      showMsg("contentMsg", "Please select a video file for this video lesson.");
      return;
    }

    setIsSavingLesson(true);
    let res;
    if (lessonForm.type === "video") {
      const fd = new FormData();
      fd.append("moduleTitle", lessonForm.moduleTitle.trim() || "Module 1");
      fd.append("title", lessonForm.title.trim());
      fd.append("type", "video");
      fd.append("content", lessonForm.content.trim());
      fd.append("isPublished", String(lessonForm.isPublished));
      fd.append("video", lessonVideoFile);
      res = await apiUpload(`/lessons/course/${encodeURIComponent(contentCourseId)}`, fd);
    } else {
      res = await apiPost(`/lessons/course/${encodeURIComponent(contentCourseId)}`, {
        moduleTitle: lessonForm.moduleTitle.trim() || "Module 1",
        title: lessonForm.title.trim(),
        type: "text",
        content: lessonForm.content.trim(),
        isPublished: lessonForm.isPublished,
      });
    }
    setIsSavingLesson(false);

    if (!res || !res.id) {
      showMsg("contentMsg", res?.message || "Failed to add lesson.");
      return;
    }

    showMsg("contentMsg", `Added "${res.title}" (${res.type}) to ${res.moduleTitle}!`);
    setLessonForm((prev) => ({
      ...prev,
      title: "",
      content: "",
    }));
    setLessonVideoFile(null);
    await fetchCourseLessonsForInstructor(contentCourseId);
  };

  // Toggles whether a structured lesson is published to students.
  const handleToggleLessonPublish = async (lesson) => {
    const res = await apiPatch(`/lessons/${lesson.id}`, {
      isPublished: !lesson.isPublished,
    });
    if (!res || !res.id) {
      showMsg("contentMsg", res?.message || "Failed to update lesson.");
      return;
    }
    showMsg("contentMsg", `"${res.title}" is now ${res.isPublished ? "published" : "draft"}.`);
    await fetchCourseLessonsForInstructor(contentCourseId);
  };

  // Deletes a structured lesson after confirmation.
  const handleDeleteLesson = async (lesson) => {
    if (!window.confirm(`Delete lesson "${lesson.title}"?`)) return;
    const ok = await apiDelete(`/lessons/${lesson.id}`);
    if (!ok) {
      showMsg("contentMsg", "Failed to delete lesson.");
      return;
    }
    showMsg("contentMsg", `Deleted lesson "${lesson.title}".`);
    await fetchCourseLessonsForInstructor(contentCourseId);
  };

  // Marks a course curriculum as complete or in progress for certificate eligibility.
  const handleToggleCourseContentComplete = async (course) => {
    if (!course?.id) return;
    const nextState = !course.isContentComplete;
    const res = await apiPatch(`/courses/${course.id}`, {
      isContentComplete: nextState,
    });
    if (!res || !res.id) {
      showMsg("contentMsg", res?.message || "Failed to update course completion status.");
      return;
    }
    showMsg(
      "contentMsg",
      nextState
        ? `"${course.title}" marked complete! Students who finish all lessons can now earn certificates.`
        : `"${course.title}" reopened for adding more modules/lessons.`
    );
    await fetchMyCourses();
  };

  // ── ENROLLED STUDENTS & COMPLETION RATES ──────────────────
  const handleSelectStudentsCourse = async (courseId) => {
    setStudentsCourseId(courseId);
    if (!courseId) {
      setEnrolledStudentsData({ totalEnrolled: 0, students: [] });
      return;
    }
    setIsLoadingStudents(true);
    const data = await apiGet(`/courses/${encodeURIComponent(courseId)}/students`);
    setIsLoadingStudents(false);
    if (data && Array.isArray(data.students)) {
      setEnrolledStudentsData({
        totalEnrolled: data.totalEnrolled || data.students.length,
        students: data.students,
      });
    } else {
      setEnrolledStudentsData({ totalEnrolled: 0, students: [] });
    }
  };

  // ── MCQ QUIZ BUILDER ──────────────────────────────────────
  const fetchCourseQuizzesForInstructor = useCallback(async (courseId) => {
    if (!courseId) {
      setCourseQuizzes([]);
      return;
    }
    setIsLoadingQuizzes(true);
    const list = await apiGet(`/quizzes/course/${encodeURIComponent(courseId)}`);
    setCourseQuizzes(Array.isArray(list) ? list : []);
    setIsLoadingQuizzes(false);
  }, []);

  // Selects a course in the quiz builder and loads its quizzes.
  const handleSelectQuizCourse = (courseId) => {
    setQuizCourseId(courseId);
    fetchCourseQuizzesForInstructor(courseId);
  };

  // Updates a quiz question's prompt, correct option index, or explanation.
  const handleQuestionChange = (qIdx, field, value) => {
    setQuizForm((prev) => {
      const updated = prev.questions.map((q, idx) =>
        idx === qIdx ? { ...q, [field]: value } : q
      );
      return { ...prev, questions: updated };
    });
  };

  // Updates an answer choice string within a draft MCQ question.
  const handleOptionChange = (qIdx, optIdx, value) => {
    setQuizForm((prev) => {
      const updated = prev.questions.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOpts = q.options.map((o, i) => (i === optIdx ? value : o));
        return { ...q, options: nextOpts };
      });
      return { ...prev, questions: updated };
    });
  };

  // Appends a new blank MCQ question to the quiz builder form.
  const handleAddQuestion = () => {
    setQuizForm((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        { prompt: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" },
      ],
    }));
  };

  // Removes an MCQ question from the quiz builder when more than one exists.
  const handleRemoveQuestion = (qIdx) => {
    setQuizForm((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, idx) => idx !== qIdx),
    }));
  };

  // Validates and saves a new timed MCQ quiz to the selected course.
  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    if (!quizCourseId) {
      showMsg("quizMsg", "Please select a course first.");
      return;
    }
    if (!quizForm.title.trim()) {
      showMsg("quizMsg", "Please enter a quiz title.");
      return;
    }

    setIsSavingQuiz(true);
    const res = await apiPost(`/quizzes/course/${encodeURIComponent(quizCourseId)}`, {
      moduleTitle: quizForm.moduleTitle.trim() || "Module 1",
      title: quizForm.title.trim(),
      timeLimitMinutes: Number(quizForm.timeLimitMinutes) || 10,
      isPublished: quizForm.isPublished,
      questions: quizForm.questions,
    });
    setIsSavingQuiz(false);

    if (!res || !res.id) {
      showMsg("quizMsg", res?.message || "Failed to create quiz.");
      return;
    }

    showMsg("quizMsg", `Quiz "${res.title}" created with ${res.questions.length} question(s)!`);
    setQuizForm({
      moduleTitle: "Module 1",
      title: "",
      timeLimitMinutes: 10,
      isPublished: true,
      questions: [{ prompt: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" }],
    });
    await fetchCourseQuizzesForInstructor(quizCourseId);
  };

  // Populates the quiz builder form with AI-generated MCQ questions.
  const handleUseGeneratedQuiz = (generatedQuiz) => {
    setQuizForm({
      moduleTitle: generatedQuiz.moduleTitle || "Module 1",
      title: generatedQuiz.title || "Generated Lesson Quiz",
      timeLimitMinutes: 10,
      isPublished: false,
      questions: generatedQuiz.questions,
    });
    showMsg("quizMsg", "AI questions loaded as a draft. Review and edit them before saving.");
  };

  // Toggles whether a quiz is published and visible to enrolled students.
  const handleToggleQuizPublish = async (quiz) => {
    const res = await apiPatch(`/quizzes/${quiz.id}`, { isPublished: !quiz.isPublished });
    if (!res || !res.id) {
      showMsg("quizMsg", res?.message || "Failed to update quiz.");
      return;
    }
    showMsg("quizMsg", `"${res.title}" is now ${res.isPublished ? "published" : "draft"}.`);
    await fetchCourseQuizzesForInstructor(quizCourseId);
  };

  // Deletes a quiz from the course after confirmation.
  const handleDeleteQuiz = async (quiz) => {
    if (!window.confirm(`Delete quiz "${quiz.title}"?`)) return;
    const ok = await apiDelete(`/quizzes/${quiz.id}`);
    if (!ok) {
      showMsg("quizMsg", "Failed to delete quiz.");
      return;
    }
    showMsg("quizMsg", `Deleted quiz "${quiz.title}".`);
    await fetchCourseQuizzesForInstructor(quizCourseId);
  };

  const draftCourses = courses.filter((c) => c.status === "draft");
  const publishedCourses = courses.filter((c) => c.status === "published");
  const completedCurriculumCount = courses.filter((c) => c.isContentComplete).length;

  if (loading || !currentUser) {
    return (
      <main className="page-shell">
        <p className="placeholder-text">Loading instructor dashboard...</p>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <section className="course-masthead" style={{ marginBottom: "1.5rem" }}>
        <SilkBackground speed={1.1} />
        <div className="course-masthead-inner">
          <div className="pulse-beacon-pill is-dark" style={{ marginBottom: "0.75rem" }}>
            <span className="pulse-beacon-ring" aria-hidden="true" />
            <span>INSTRUCTOR STUDIO · AUTHORING MODE</span>
          </div>
          <BlurText as="h1" text="Course Management" className="masthead-title" />
          <p className="masthead-desc">
            Author courses, structure readings &amp; video lectures, create timed MCQ quizzes, and track student progress.
          </p>
        </div>
      </section>

      <section className="admin-stats-grid" aria-label="Instructor summary" style={{ marginBottom: "1.75rem" }}>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">
            <span className="pulse-beacon-dot" aria-hidden="true" /> Total Courses
          </span>
          <strong className="admin-stat-value"><CountUp to={courses.length} /></strong>
        </SpotlightCard>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">Published</span>
          <strong className="admin-stat-value"><CountUp to={publishedCourses.length} /></strong>
        </SpotlightCard>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">Drafts</span>
          <strong className="admin-stat-value"><CountUp to={draftCourses.length} /></strong>
        </SpotlightCard>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">Curriculum Completed</span>
          <strong className="admin-stat-value"><CountUp to={completedCurriculumCount} /></strong>
        </SpotlightCard>
      </section>

      <div className="action-bar">
        <button
          type="button"
          className={`button ${activeSection === "create" ? "" : "secondary"}`}
          onClick={() => handleShowSection("create")}
        >
          Create Course
        </button>
        <button
          type="button"
          className={`button ${activeSection === "edit" ? "" : "secondary"}`}
          onClick={() => handleShowSection("edit")}
        >
          Edit Course
        </button>
        <button
          type="button"
          className={`button ${activeSection === "publish" ? "" : "secondary"}`}
          onClick={() => handleShowSection("publish")}
        >
          Publish Course
        </button>
        <button
          type="button"
          className={`button ${activeSection === "content" ? "" : "secondary"}`}
          onClick={() => handleShowSection("content")}
        >
          Course Content
        </button>
        <button
          type="button"
          className={`button ${activeSection === "upload" ? "" : "secondary"}`}
          onClick={() => handleShowSection("upload")}
        >
          Upload Video
        </button>
        <button
          type="button"
          className={`button ${activeSection === "quizzes" ? "" : "secondary"}`}
          onClick={() => handleShowSection("quizzes")}
        >
          Quizzes (MCQ)
        </button>
        <button
          type="button"
          className={`button ${activeSection === "students" ? "" : "secondary"}`}
          onClick={() => handleShowSection("students")}
        >
          Enrolled Students
        </button>
        <button
          type="button"
          className={`button secondary ${activeSection === "remove" ? "danger-btn" : ""}`}
          onClick={() => handleShowSection("remove")}
        >
          Remove Course
        </button>
      </div>

      {/* CREATE SECTION */}
      <section
        id="createSection"
        className={`course-section ${activeSection === "create" ? "" : "hidden"}`}
      >
        <h2>Create a New Course</h2>
        <div className="field-group">
          <label htmlFor="courseTitle">Course Title</label>
          <input
            type="text"
            id="courseTitle"
            placeholder="e.g. JavaScript for Beginners"
            value={createForm.title}
            onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
          />
        </div>
        <div className="field-group">
          <label htmlFor="courseCategory">Category</label>
          <select
            id="courseCategory"
            value={createForm.category}
            onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
          >
            <option value="">-- Select --</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="field-group">
          <label htmlFor="courseDesc">Description</label>
          <textarea
            id="courseDesc"
            placeholder="Brief description of the course..."
            value={createForm.desc}
            onChange={(e) => setCreateForm({ ...createForm, desc: e.target.value })}
          />
        </div>
        <button type="button" className="button" onClick={handleCreateCourse}>
          Save Course
        </button>
        {messages.createMsg && (
          <p id="createMsg" className="msg">
            {messages.createMsg}
          </p>
        )}
      </section>

      {/* EDIT SECTION */}
      <section
        id="editSection"
        className={`course-section ${activeSection === "edit" ? "" : "hidden"}`}
      >
        <h2>Edit a Course</h2>
        <div className="field-group">
          <label htmlFor="editSelect">Select Course</label>
          <select
            id="editSelect"
            value={selectedEditId}
            onChange={(e) => handleSelectCourseForEdit(e.target.value)}
          >
            <option value="">-- Choose a course --</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
        </div>

        <div id="editFields" className={selectedEditId ? "" : "hidden"}>
          <div className="field-group">
            <label htmlFor="editTitle">Title</label>
            <input
              type="text"
              id="editTitle"
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            />
          </div>
          <div className="field-group">
            <label htmlFor="editCategory">Category</label>
            <select
              id="editCategory"
              value={editForm.category}
              onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="editDesc">Description</label>
            <textarea
              id="editDesc"
              value={editForm.desc}
              onChange={(e) => setEditForm({ ...editForm, desc: e.target.value })}
            />
          </div>
          <button type="button" className="button" onClick={handleSaveCourseEdit}>
            Update Course
          </button>
        </div>
        {messages.editMsg && (
          <p id="editMsg" className="msg">
            {messages.editMsg}
          </p>
        )}
      </section>

      {/* PUBLISH SECTION */}
      <section
        id="publishSection"
        className={`course-section ${activeSection === "publish" ? "" : "hidden"}`}
      >
        <h2>Publish a Course</h2>
        <p className="placeholder-text">Select a draft course below to publish it.</p>
        <div id="publishList" className="course-list">
          {draftCourses.length === 0 ? (
            <p>No draft courses to publish.</p>
          ) : (
            draftCourses.map((c) => (
              <div key={c.id} className="publish-item">
                <span>
                  {c.title} — {c.category}
                </span>
                <button
                  type="button"
                  className="button"
                  onClick={() => handlePublishCourse(c.id)}
                >
                  Publish
                </button>
              </div>
            ))
          )}
        </div>
        {messages.publishMsg && (
          <p id="publishMsg" className="msg">
            {messages.publishMsg}
          </p>
        )}
      </section>

      {/* COURSE CONTENT BUILDER SECTION (TEXT + VIDEO) */}
      <section
        id="contentSection"
        className={`course-section ${activeSection === "content" ? "" : "hidden"}`}
      >
        <h2>Course Content (Modules, Readings &amp; Videos)</h2>
        <p className="placeholder-text">
          Select an existing course and add structured text readings or video lessons, just like Coursera.
        </p>

        <form onSubmit={handleCreateLesson}>
          <div className="field-group">
            <label htmlFor="contentCourseSelect">Select Course</label>
            <select
              id="contentCourseSelect"
              value={contentCourseId}
              onChange={(e) => handleSelectContentCourse(e.target.value)}
            >
              <option value="">-- Choose a course --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.status})
                </option>
              ))}
            </select>
          </div>

          {contentCourseId && (() => {
            const selectedCourseObj = courses.find((c) => String(c.id) === String(contentCourseId));
            if (!selectedCourseObj) return null;
            return (
              <div
                className="info-banner"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                  marginBottom: "1.25rem",
                }}
              >
                <span>
                  Course Curriculum Status:{" "}
                  <strong>
                    {selectedCourseObj.isContentComplete
                      ? "Completed (Certificates Unlocked)"
                      : "In Progress (More modules can be added)"}
                  </strong>
                </span>
                <button
                  type="button"
                  className={selectedCourseObj.isContentComplete ? "button secondary" : "button"}
                  onClick={() => handleToggleCourseContentComplete(selectedCourseObj)}
                >
                  {selectedCourseObj.isContentComplete
                    ? "Reopen to Add More Content"
                    : "Mark Course Content Completed ✓"}
                </button>
              </div>
            );
          })()}

          <div className="field-group">
            <label htmlFor="lessonModule">Module / Week Name</label>
            <input
              id="lessonModule"
              type="text"
              placeholder="e.g. Module 1: Fundamentals"
              value={lessonForm.moduleTitle}
              onChange={(e) => setLessonForm({ ...lessonForm, moduleTitle: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="lessonType">Content Type</label>
            <select
              id="lessonType"
              value={lessonForm.type}
              onChange={(e) => setLessonForm({ ...lessonForm, type: e.target.value })}
            >
              <option value="text">Text / Reading Material</option>
              <option value="video">Video Lecture</option>
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="lessonTitle">Lesson Title</label>
            <input
              id="lessonTitle"
              type="text"
              placeholder="e.g. Week 1 Overview & Key Concepts"
              value={lessonForm.title}
              onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="lessonContent">
              {lessonForm.type === "text" ? "Reading Content (Text)" : "Video Notes / Summary (optional)"}
            </label>
            <textarea
              id="lessonContent"
              rows={lessonForm.type === "text" ? 6 : 3}
              placeholder={
                lessonForm.type === "text"
                  ? "Write the full reading notes, explanations, or study guide here..."
                  : "Optional notes or summary to display below the video..."
              }
              value={lessonForm.content}
              onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })}
            />
          </div>

          {lessonForm.type === "video" && (
            <div className="field-group">
              <label htmlFor="lessonVideoFile">Video File (MP4, WebM, OGG, MOV)</label>
              <input
                id="lessonVideoFile"
                type="file"
                accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
                onChange={(e) => setLessonVideoFile(e.target.files?.[0] || null)}
              />
            </div>
          )}

          <div className="field-group" style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <input
              id="lessonPublishToggle"
              type="checkbox"
              checked={lessonForm.isPublished}
              onChange={(e) => setLessonForm({ ...lessonForm, isPublished: e.target.checked })}
              style={{ width: "auto" }}
            />
            <label htmlFor="lessonPublishToggle" style={{ margin: 0 }}>
              Publish lesson immediately
            </label>
          </div>

          <button type="submit" className="button" disabled={isSavingLesson}>
            {isSavingLesson ? "Saving Lesson..." : "Add Lesson to Course"}
          </button>
        </form>

        {messages.contentMsg && (
          <p id="contentMsg" className="msg">
            {messages.contentMsg}
          </p>
        )}

        {contentCourseId && (
          <div style={{ marginTop: "1.75rem" }}>
            <h3>Structured Curriculum for Selected Course</h3>
            {isLoadingLessons ? (
              <p className="placeholder-text">Loading curriculum...</p>
            ) : courseLessons.length === 0 ? (
              <p className="placeholder-text">No lessons added to this course yet.</p>
            ) : (
              <div className="course-list">
                {courseLessons.map((lesson, idx) => (
                  <div key={lesson.id} className="publish-item" style={{ gap: "1rem", flexWrap: "wrap" }}>
                    <div>
                      <span className="badge badge-draft" style={{ marginRight: "0.5rem" }}>
                        {lesson.moduleTitle || "Module 1"}
                      </span>
                      <strong>
                        {idx + 1}. {lesson.title}
                      </strong>{" "}
                      <span className="badge badge-draft">
                        {lesson.type === "video" ? "Video" : "Reading"}
                      </span>{" "}
                      <span className={`badge ${lesson.isPublished ? "badge-published" : "badge-draft"}`}>
                        {lesson.isPublished ? "Published" : "Draft"}
                      </span>
                    </div>
                    <div className="actions" style={{ marginTop: 0 }}>
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() => handleToggleLessonPublish(lesson)}
                      >
                        {lesson.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        className="button danger-btn"
                        onClick={() => handleDeleteLesson(lesson)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* UPLOAD VIDEO SECTION */}
      <section
        id="uploadVideoSection"
        className={`course-section ${activeSection === "upload" ? "" : "hidden"}`}
      >
        <h2>Upload Course Video</h2>
        <p className="placeholder-text">
          Upload a video lesson to any of your courses. Enrolled students are notified immediately when published.
        </p>

        <form onSubmit={handleUploadVideo}>
          <div className="field-group">
            <label htmlFor="uploadCourseSelect">Select Course</label>
            <select
              id="uploadCourseSelect"
              value={uploadCourseId}
              onChange={(e) => handleSelectUploadCourse(e.target.value)}
            >
              <option value="">-- Choose a course --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.status})
                </option>
              ))}
            </select>
          </div>

          {contentCourseId && (() => {
            const selectedCourseObj = courses.find((c) => String(c.id) === String(contentCourseId));
            if (!selectedCourseObj) return null;
            return (
              <div
                className="info-banner"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                  marginBottom: "1.25rem",
                }}
              >
                <span>
                  Course Curriculum Status:{" "}
                  <strong>
                    {selectedCourseObj.isContentComplete
                      ? "Completed (Certificates Unlocked)"
                      : "In Progress (More modules can be added)"}
                  </strong>
                </span>
                <button
                  type="button"
                  className={selectedCourseObj.isContentComplete ? "button secondary" : "button"}
                  onClick={() => handleToggleCourseContentComplete(selectedCourseObj)}
                >
                  {selectedCourseObj.isContentComplete
                    ? "Reopen to Add More Content"
                    : "Mark Course Content Completed ✓"}
                </button>
              </div>
            );
          })()}

          <div className="field-group">
            <label htmlFor="videoTitle">Video Title</label>
            <input
              id="videoTitle"
              type="text"
              placeholder="e.g. Lesson 1: Introduction & Setup"
              value={videoForm.title}
              onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="videoDesc">Video Description (optional)</label>
            <textarea
              id="videoDesc"
              placeholder="Summary of what this video covers..."
              value={videoForm.description}
              onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="videoFile">Video File (MP4, WebM, OGG, MOV)</label>
            <input
              id="videoFile"
              type="file"
              accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
              onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="field-group" style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <input
              id="videoPublishToggle"
              type="checkbox"
              checked={videoForm.isPublished}
              onChange={(e) => setVideoForm({ ...videoForm, isPublished: e.target.checked })}
              style={{ width: "auto" }}
            />
            <label htmlFor="videoPublishToggle" style={{ margin: 0 }}>
              Publish immediately and notify enrolled students
            </label>
          </div>

          <button type="submit" className="button" disabled={isUploadingVideo}>
            {isUploadingVideo ? "Uploading Video..." : "Upload Video"}
          </button>
        </form>

        {messages.uploadMsg && (
          <p id="uploadMsg" className="msg">
            {messages.uploadMsg}
          </p>
        )}

        {uploadCourseId && (
          <div style={{ marginTop: "1.75rem" }}>
            <h3>Uploaded Videos for Selected Course</h3>
            {isLoadingVideos ? (
              <p className="placeholder-text">Loading videos...</p>
            ) : courseVideos.length === 0 ? (
              <p className="placeholder-text">No videos uploaded for this course yet.</p>
            ) : (
              <div className="course-list">
                {courseVideos.map((v) => (
                  <div key={v.id} className="publish-item">
                    <div>
                      <span>{v.title}</span>{" "}
                      <span
                        className={`badge ${v.isPublished ? "badge-published" : "badge-draft"}`}
                        style={{ marginLeft: "0.5rem" }}
                      >
                        {v.isPublished ? "Published" : "Draft"}
                      </span>
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() => handleToggleVideoPublish(v)}
                      >
                        {v.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        className="button danger-btn"
                        onClick={() => handleDeleteVideo(v)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ENROLLED STUDENTS & COMPLETION RATES */}
      <section
        id="studentsSection"
        className={`course-section ${activeSection === "students" ? "" : "hidden"}`}
      >
        <h2>Enrolled Students &amp; Completion Rates</h2>
        <p className="placeholder-text">
          Select one of your courses to view how many students are enrolled, their names, and their progress.
        </p>

        <div className="field-group">
          <label htmlFor="studentsCourseSelect">Select Course</label>
          <select
            id="studentsCourseSelect"
            value={studentsCourseId}
            onChange={(e) => handleSelectStudentsCourse(e.target.value)}
          >
            <option value="">-- Choose a course --</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
        </div>

        {studentsCourseId && (
          <div>
            <p className="course-count" style={{ marginBottom: "1rem" }}>
              Total Enrolled Students: <strong>{enrolledStudentsData.totalEnrolled}</strong>
            </p>

            <table>
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Email</th>
                  <th>Access</th>
                  <th>Completion Rate</th>
                  <th>Enrolled Date</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingStudents ? (
                  <tr>
                    <td colSpan="5" className="placeholder-text">
                      Loading enrolled students...
                    </td>
                  </tr>
                ) : enrolledStudentsData.students.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="placeholder-text">
                      No students enrolled in this course yet.
                    </td>
                  </tr>
                ) : (
                  enrolledStudentsData.students.map((stu) => (
                    <tr key={stu.enrollmentId}>
                      <td>
                        <strong>{stu.name}</strong>
                      </td>
                      <td>{stu.email}</td>
                      <td>
                        <span
                          className={`badge ${stu.hasAccess ? "badge-published" : "badge-draft"}`}
                        >
                          {stu.hasAccess ? "Active" : "Revoked"}
                        </span>
                      </td>
                      <td>
                        <strong>{stu.completionPercent}%</strong>{" "}
                        {stu.isCompleted && (
                          <span className="badge badge-published" style={{ marginLeft: "0.35rem" }}>
                            Completed
                          </span>
                        )}
                      </td>
                      <td>
                        {stu.enrolledAt ? new Date(stu.enrolledAt).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MCQ QUIZ BUILDER SECTION */}
      <section
        id="quizzesSection"
        className={`course-section ${activeSection === "quizzes" ? "" : "hidden"}`}
      >
        <h2>Create Course Quiz (MCQ)</h2>
        <p className="placeholder-text">
          Add multiple-choice questions with the correct answer and an explanation shown when students attempt the quiz.
        </p>

        {quizCourseId && (
          <AIQuizGenerator courseId={quizCourseId} onUseQuestions={handleUseGeneratedQuiz} />
        )}

        <form onSubmit={handleCreateQuiz}>
          <div className="field-group">
            <label htmlFor="quizCourseSelect">Select Course</label>
            <select
              id="quizCourseSelect"
              value={quizCourseId}
              onChange={(e) => handleSelectQuizCourse(e.target.value)}
            >
              <option value="">-- Choose a course --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.status})
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="quizModuleTitle">Module / Week Name</label>
            <input
              id="quizModuleTitle"
              type="text"
              value={quizForm.moduleTitle}
              onChange={(e) => setQuizForm({ ...quizForm, moduleTitle: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="quizTitle">Quiz Title</label>
            <input
              id="quizTitle"
              type="text"
              placeholder="e.g. Week 1 Knowledge Check"
              value={quizForm.title}
              onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="quizTimeLimit">Time Limit (Minutes)</label>
            <input
              id="quizTimeLimit"
              type="number"
              min="1"
              max="180"
              value={quizForm.timeLimitMinutes}
              onChange={(e) =>
                setQuizForm({ ...quizForm, timeLimitMinutes: Number(e.target.value) || 10 })
              }
            />
          </div>

          {quizForm.questions.map((q, qIdx) => (
            <div key={qIdx} className="quiz-builder-card">
              <div className="section-header-row" style={{ marginBottom: "0.75rem" }}>
                <strong>Question {qIdx + 1}</strong>
                {quizForm.questions.length > 1 && (
                  <button
                    type="button"
                    className="button danger-btn"
                    style={{ padding: "0.25rem 0.6rem", fontSize: "0.8rem" }}
                    onClick={() => handleRemoveQuestion(qIdx)}
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="field-group">
                <label>Question Prompt</label>
                <input
                  type="text"
                  placeholder="Enter your question..."
                  value={q.prompt}
                  onChange={(e) => handleQuestionChange(qIdx, "prompt", e.target.value)}
                />
              </div>

              <div className="quiz-options-grid">
                {q.options.map((opt, optIdx) => (
                  <div key={optIdx} className="field-group">
                    <label>Option {optIdx + 1}</label>
                    <input
                      type="text"
                      placeholder={`Option ${optIdx + 1}`}
                      value={opt}
                      onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              <div className="field-group">
                <label>Correct Answer</label>
                <select
                  value={q.correctIndex}
                  onChange={(e) =>
                    handleQuestionChange(qIdx, "correctIndex", Number(e.target.value))
                  }
                >
                  {q.options.map((opt, optIdx) => (
                    <option key={optIdx} value={optIdx}>
                      Option {optIdx + 1}{opt.trim() ? `: ${opt}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label>Correct Answer Explanation (shown after student submits)</label>
                <textarea
                  rows={2}
                  placeholder="Explain why this answer is correct..."
                  value={q.explanation}
                  onChange={(e) => handleQuestionChange(qIdx, "explanation", e.target.value)}
                />
              </div>
            </div>
          ))}

          <div className="actions" style={{ marginBottom: "1rem" }}>
            <button type="button" className="button secondary" onClick={handleAddQuestion}>
              + Add Another Question
            </button>
            <button type="submit" className="button" disabled={isSavingQuiz}>
              {isSavingQuiz ? "Saving Quiz..." : "Save Quiz"}
            </button>
          </div>
        </form>

        {messages.quizMsg && (
          <p id="quizMsg" className="msg">
            {messages.quizMsg}
          </p>
        )}

        {quizCourseId && (
          <div style={{ marginTop: "1.5rem" }}>
            <h3>Existing Quizzes for Selected Course</h3>
            {isLoadingQuizzes ? (
              <p className="placeholder-text">Loading quizzes...</p>
            ) : courseQuizzes.length === 0 ? (
              <p className="placeholder-text">No quizzes created for this course yet.</p>
            ) : (
              <div className="course-list">
                {courseQuizzes.map((qz) => (
                  <div key={qz.id} className="publish-item" style={{ gap: "1rem", flexWrap: "wrap" }}>
                    <div>
                      <span className="badge badge-draft" style={{ marginRight: "0.5rem" }}>
                        {qz.moduleTitle || "Module 1"}
                      </span>
                      <strong>{qz.title}</strong> ({qz.questions?.length || 0} Qs ·{" "}
                      {qz.timeLimitMinutes || 10} min){" "}
                      <span className={`badge ${qz.isPublished ? "badge-published" : "badge-draft"}`}>
                        {qz.isPublished ? "Published" : "Draft"}
                      </span>
                    </div>
                    <div className="actions" style={{ marginTop: 0 }}>
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() => handleToggleQuizPublish(qz)}
                      >
                        {qz.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        className="button danger-btn"
                        onClick={() => handleDeleteQuiz(qz)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* REMOVE SECTION */}
      <section
        id="removeSection"
        className={`course-section ${activeSection === "remove" ? "" : "hidden"}`}
      >
        <h2>Remove a Course</h2>
        <p className="placeholder-text">All your courses are listed below. Click Remove to delete.</p>
        <div id="removeList" className="course-list">
          {courses.length === 0 ? (
            <p>No courses to remove.</p>
          ) : (
            courses.map((c) => (
              <div key={c.id} className="publish-item">
                <span>
                  {c.title} — {c.category}{" "}
                  <strong style={{ fontSize: "0.85em", color: c.status === "published" ? "#16a34a" : "#d97706" }}>
                    ({c.status})
                  </strong>
                </span>
                <button
                  type="button"
                  className="button danger-btn"
                  onClick={() => handleDeleteCourse(c.id, c.title)}
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
        {messages.removeMsg && (
          <p id="removeMsg" className="msg">
            {messages.removeMsg}
          </p>
        )}
      </section>

      {/* MY COURSES TABLE */}
      <section className="course-section table-section">
        <h2>My Courses</h2>
        <table id="courseTable">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Status</th>
              <th>Curriculum</th>
            </tr>
          </thead>
          <tbody id="courseTableBody">
            {isLoadingCourses ? (
              <tr>
                <td colSpan="4" className="placeholder-text">
                  Loading courses...
                </td>
              </tr>
            ) : courses.length === 0 ? (
              <tr>
                <td colSpan="4" className="placeholder-text">
                  No courses yet.
                </td>
              </tr>
            ) : (
              courses.map((c) => (
                <tr key={c.id}>
                  <td>{c.title}</td>
                  <td>{c.category}</td>
                  <td>
                    <span
                      className={`badge ${
                        c.status === "published" ? "badge-published" : "badge-draft"
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="button secondary"
                      style={{ padding: "0.3rem 0.65rem", fontSize: "0.8rem" }}
                      onClick={() => handleToggleCourseContentComplete(c)}
                    >
                      {c.isContentComplete ? "Completed ✓ (Reopen)" : "Mark Completed"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
