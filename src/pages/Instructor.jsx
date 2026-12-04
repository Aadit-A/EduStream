import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiGet, apiPost, apiPatch, apiDelete, apiUpload } from "../api/api.js";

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
  });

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

  // Load instructor courses
  const fetchMyCourses = useCallback(async () => {
    if (!currentUser?.id) return;
    setIsLoadingCourses(true);
    const allCourses = await apiGet("/courses");
    const my = (Array.isArray(allCourses) ? allCourses : []).filter(
      (c) => c && c.instructorId === currentUser.id
    );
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

  const handleSelectUploadCourse = async (courseId) => {
    setUploadCourseId(courseId);
    await fetchCourseVideosForInstructor(courseId);
  };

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

  const draftCourses = courses.filter((c) => c.status === "draft");
  const publishedCourses = courses.filter((c) => c.status === "published");

  if (loading || !currentUser) {
    return (
      <main className="page-shell">
        <p className="placeholder-text">Loading instructor dashboard...</p>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <p className="eyebrow">Instructor Panel</p>
      <h1>Course Management</h1>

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
          className={`button ${activeSection === "upload" ? "" : "secondary"}`}
          onClick={() => handleShowSection("upload")}
        >
          Upload Video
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
            </tr>
          </thead>
          <tbody id="courseTableBody">
            {isLoadingCourses ? (
              <tr>
                <td colSpan="3" className="placeholder-text">
                  Loading courses...
                </td>
              </tr>
            ) : courses.length === 0 ? (
              <tr>
                <td colSpan="3" className="placeholder-text">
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
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
