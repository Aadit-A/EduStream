import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api/api.js";
import BlurText from "../components/BlurText.jsx";
import CountUp from "../components/CountUp.jsx";
import SilkBackground from "../components/SilkBackground.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";
import AdminReportsTab from "../components/AdminReportsTab.jsx";

const ROLES = ["student", "instructor", "admin"];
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

// Renders the administrator dashboard for managing accounts, courses, content, and reports.
export default function Admin() {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "reports" ? "reports" : "management";

  const [users, setUsers] = useState([]);
  const [contactReports, setContactReports] = useState([]);
  const [isLoadingReports, setIsLoadingReports] = useState(false);
  const [draftEdits, setDraftEdits] = useState({});
  const [roleFilter, setRoleFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Per-instructor course management state
  const [selectedInstructor, setSelectedInstructor] = useState(null);
  const [instructorCourses, setInstructorCourses] = useState([]);
  const [courseFilter, setCourseFilter] = useState("published");
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [courseForm, setCourseForm] = useState({
    title: "",
    category: "",
    description: "",
    status: "published",
  });
  const [courseFeedback, setCourseFeedback] = useState({ type: "", text: "" });
  const [isSubmittingCourse, setIsSubmittingCourse] = useState(false);
  const coursePanelRef = useRef(null);

  // Student enrollment & course access state
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showAllEnrollments, setShowAllEnrollments] = useState(false);
  const [enrollments, setEnrollments] = useState([]);
  const [publishedCourses, setPublishedCourses] = useState([]);
  const [selectedCourseToGrant, setSelectedCourseToGrant] = useState("");
  const [isLoadingEnrollments, setIsLoadingEnrollments] = useState(false);
  const [enrollmentFeedback, setEnrollmentFeedback] = useState({ type: "", text: "" });
  const enrollmentPanelRef = useRef(null);

  // Student certificates state
  const [studentCertificates, setStudentCertificates] = useState([]);
  const [isLoadingCertificates, setIsLoadingCertificates] = useState(false);
  const [certificateFeedback, setCertificateFeedback] = useState({ type: "", text: "" });
  const certificatePanelRef = useRef(null);

  // Platform-wide course, video & quiz management state
  const [allCourses, setAllCourses] = useState([]);
  const [allCourseSearch, setAllCourseSearch] = useState("");
  const [allCourseStatusFilter, setAllCourseStatusFilter] = useState("all");
  const [allCourseCompletionFilter, setAllCourseCompletionFilter] = useState("all");
  const [isLoadingAllCourses, setIsLoadingAllCourses] = useState(false);
  const [allCoursesFeedback, setAllCoursesFeedback] = useState({ type: "", text: "" });

  // Selected course content (videos & quizzes) drawer
  const [selectedContentCourse, setSelectedContentCourse] = useState(null);
  const [courseVideos, setCourseVideos] = useState([]);
  const [courseQuizzes, setCourseQuizzes] = useState([]);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [contentFeedback, setContentFeedback] = useState({ type: "", text: "" });
  const contentPanelRef = useRef(null);

  // Audit logs state
  const [activityLogs, setActivityLogs] = useState([]);
  const [logActionFilter, setLogActionFilter] = useState("all");
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // Displays a temporary status banner in the user accounts section.
  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback({ type: "", text: "" });
    }, 3500);
  };

  // Displays a temporary status banner in the instructor courses drawer.
  const showCourseFeedback = (type, text) => {
    setCourseFeedback({ type, text });
    setTimeout(() => {
      setCourseFeedback({ type: "", text: "" });
    }, 3500);
  };

  // Displays a temporary status banner in the student enrollments section.
  const showEnrollmentFeedback = (type, text) => {
    setEnrollmentFeedback({ type, text });
    setTimeout(() => {
      setEnrollmentFeedback({ type: "", text: "" });
    }, 3500);
  };

  // Displays a temporary status banner in the student certificates section.
  const showCertificateFeedback = (type, text) => {
    setCertificateFeedback({ type, text });
    setTimeout(() => {
      setCertificateFeedback({ type: "", text: "" });
    }, 4500);
  };

  // Displays a temporary status banner in the global courses table.
  const showAllCoursesFeedback = (type, text) => {
    setAllCoursesFeedback({ type, text });
    setTimeout(() => {
      setAllCoursesFeedback({ type: "", text: "" });
    }, 3500);
  };

  // Displays a temporary status banner in the admin course content inspector.
  const showContentFeedback = (type, text) => {
    setContentFeedback({ type, text });
    setTimeout(() => {
      setContentFeedback({ type: "", text: "" });
    }, 3500);
  };

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    const data = await apiGet("/admin/users");
    const list = Array.isArray(data) ? data : [];
    setUsers(list);

    const initialDrafts = {};
    list.forEach((u) => {
      initialDrafts[u.id] = {
        name: u.name || "",
        role: u.role || "student",
        isVerified: u.isVerified !== false,
      };
    });
    setDraftEdits(initialDrafts);
    setIsLoading(false);
  }, []);

  const fetchPublishedCourses = useCallback(async () => {
    const all = await apiGet("/courses");
    const published = (Array.isArray(all) ? all : []).filter(
      (c) => c && c.status === "published"
    );
    setPublishedCourses(published);
  }, []);

  const fetchAllCourses = useCallback(async () => {
    setIsLoadingAllCourses(true);
    const data = await apiGet("/admin/courses");
    setAllCourses(Array.isArray(data) ? data : []);
    setIsLoadingAllCourses(false);
  }, []);

  const fetchInstructorCourses = useCallback(async (instructorId, statusFilter = "published") => {
    if (!instructorId) return;
    setIsLoadingCourses(true);
    const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
    const data = await apiGet(`/admin/instructors/${instructorId}/courses${query}`);
    setInstructorCourses(Array.isArray(data) ? data : []);
    setIsLoadingCourses(false);
  }, []);

  const fetchEnrollments = useCallback(async (studentId = null) => {
    setIsLoadingEnrollments(true);
    const path = studentId
      ? `/admin/students/${studentId}/enrollments`
      : "/admin/enrollments";
    const data = await apiGet(path);
    setEnrollments(Array.isArray(data) ? data : []);
    setIsLoadingEnrollments(false);
  }, []);

  const fetchStudentCertificates = useCallback(async (studentId) => {
    if (!studentId) {
      setStudentCertificates([]);
      return;
    }
    setIsLoadingCertificates(true);
    const data = await apiGet(`/admin/students/${studentId}/certificates`);
    setStudentCertificates(Array.isArray(data) ? data : []);
    setIsLoadingCertificates(false);
  }, []);

  const fetchActivityLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    const data = await apiGet("/activity-logs");
    setActivityLogs(Array.isArray(data) ? data : []);
    setIsLoadingLogs(false);
  }, []);

  const fetchContactReports = useCallback(async () => {
    setIsLoadingReports(true);
    const data = await apiGet("/contact-reports");
    setContactReports(Array.isArray(data) ? data : []);
    setIsLoadingReports(false);
  }, []);

  useEffect(() => {
    if (currentUser?.role === "admin") {
      fetchUsers();
      fetchPublishedCourses();
      fetchAllCourses();
      fetchActivityLogs();
      fetchContactReports();
    }
  }, [currentUser, fetchUsers, fetchPublishedCourses, fetchAllCourses, fetchActivityLogs, fetchContactReports]);

  // Updates local editable draft fields for a user row in the admin table.
  const handleDraftChange = (userId, field, value) => {
    setDraftEdits((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        [field]: value,
      },
    }));
  };

  // Saves edited user name, role, and verification state to the backend.
  const handleSaveUser = async (userId) => {
    const draft = draftEdits[userId];
    if (!draft) return;

    if (!draft.name.trim() || draft.name.trim().length < 2) {
      showFeedback("error", "Name must be at least 2 characters.");
      return;
    }

    setBusyId(userId);
    const result = await apiPatch(`/admin/users/${userId}`, {
      name: draft.name.trim(),
      role: draft.role,
      isVerified: Boolean(draft.isVerified),
    });
    setBusyId(null);

    if (!result || !result.user) {
      showFeedback("error", result?.message || "Failed to update account.");
      return;
    }

    showFeedback("success", result.message || "Account updated.");
    if (selectedInstructor?.id === userId && draft.role !== "instructor") {
      setSelectedInstructor(null);
      setInstructorCourses([]);
    }
    if (selectedStudent?.id === userId && draft.role !== "student") {
      setSelectedStudent(null);
      setEnrollments([]);
    }
    await fetchUsers();
  };

  // Deletes a user account after confirmation if it is not the current admin.
  const handleDeleteUser = async (user) => {
    if (String(user.id) === String(currentUser?.id)) {
      showFeedback("error", "You cannot delete your own admin account.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${user.name}" (${user.email})?`
    );
    if (!confirmed) return;

    setBusyId(user.id);
    const ok = await apiDelete(`/admin/users/${user.id}`);
    setBusyId(null);

    if (!ok) {
      showFeedback("error", "Failed to delete account.");
      return;
    }

    if (selectedInstructor?.id === user.id) {
      setSelectedInstructor(null);
      setInstructorCourses([]);
    }
    if (selectedStudent?.id === user.id) {
      setSelectedStudent(null);
      setEnrollments([]);
      setStudentCertificates([]);
    }

    showFeedback("success", `Deleted account ${user.email}.`);
    await fetchUsers();
  };

  // Opens the course management panel for a selected instructor.
  const handleOpenInstructorCourses = async (instructor) => {
    setSelectedInstructor(instructor);
    setCourseFilter("published");
    setCourseFeedback({ type: "", text: "" });
    await fetchInstructorCourses(instructor.id, "published");
    setTimeout(() => {
      coursePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Switches between published and all courses for the selected instructor.
  const handleCourseFilterChange = async (nextFilter) => {
    setCourseFilter(nextFilter);
    if (selectedInstructor) {
      await fetchInstructorCourses(selectedInstructor.id, nextFilter);
    }
  };

  // Creates a new course on behalf of the selected instructor.
  const handleAddCourseForInstructor = async (e) => {
    e.preventDefault();
    if (!selectedInstructor) return;

    const title = courseForm.title.trim();
    const category = courseForm.category.trim();
    const description = courseForm.description.trim();

    if (title.length < 3 || !category) {
      showCourseFeedback("error", "Course title (min 3 chars) and category are required.");
      return;
    }

    setIsSubmittingCourse(true);
    const created = await apiPost(`/admin/instructors/${selectedInstructor.id}/courses`, {
      title,
      category,
      description,
      status: courseForm.status,
    });
    setIsSubmittingCourse(false);

    if (!created || !created.id) {
      showCourseFeedback("error", created?.message || "Failed to add course.");
      return;
    }

    setCourseForm({ title: "", category: "", description: "", status: "published" });
    showCourseFeedback("success", `Added "${created.title}" (${created.status}) for ${selectedInstructor.name}.`);
    await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    await fetchPublishedCourses();
    await fetchAllCourses();
    await fetchActivityLogs();
  };

  // Deletes a course owned by the selected instructor after confirmation.
  const handleDeleteInstructorCourse = async (course) => {
    if (!selectedInstructor) return;
    const confirmed = window.confirm(`Delete course "${course.title}"?`);
    if (!confirmed) return;

    const ok = await apiDelete(`/admin/courses/${course.id}`);
    if (!ok) {
      showCourseFeedback("error", "Failed to delete course.");
      return;
    }

    if (selectedContentCourse?.id === course.id) {
      setSelectedContentCourse(null);
      setCourseVideos([]);
      setCourseQuizzes([]);
    }

    showCourseFeedback("success", `Deleted "${course.title}".`);
    await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    await fetchPublishedCourses();
    await fetchAllCourses();
    await fetchActivityLogs();
  };

  // Toggles whether a course's curriculum is marked complete for certificates.
  const handleToggleCourseCompletion = async (course, targetSource = "global") => {
    const nextComplete = !course.isContentComplete;
    const res = await apiPatch(`/admin/courses/${course.id}`, {
      isContentComplete: nextComplete,
    });
    const notify = targetSource === "instructor" ? showCourseFeedback : showAllCoursesFeedback;

    if (!res || !res.course) {
      notify("error", res?.message || "Failed to update course completion status.");
      return;
    }

    notify(
      "success",
      `"${course.title}" marked as ${nextComplete ? "Completed" : "Not Completed"}.`
    );
    await fetchAllCourses();
    if (selectedInstructor) {
      await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    }
    if (selectedContentCourse?.id === course.id) {
      setSelectedContentCourse(res.course);
    }
    await fetchActivityLogs();
  };

  // Toggles a course's publication status between published and draft.
  const handleToggleCoursePublishStatus = async (course, targetSource = "global") => {
    const nextStatus = course.status === "published" ? "draft" : "published";
    const res = await apiPatch(`/admin/courses/${course.id}`, {
      status: nextStatus,
    });
    const notify = targetSource === "instructor" ? showCourseFeedback : showAllCoursesFeedback;

    if (!res || !res.course) {
      notify("error", res?.message || "Failed to update course publish status.");
      return;
    }

    notify("success", `"${course.title}" is now ${nextStatus}.`);
    await fetchAllCourses();
    await fetchPublishedCourses();
    if (selectedInstructor) {
      await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    }
    if (selectedContentCourse?.id === course.id) {
      setSelectedContentCourse(res.course);
    }
    await fetchActivityLogs();
  };

  // Permanently deletes a course and its assets from the global admin table.
  const handleDeleteCourseGlobal = async (course) => {
    const confirmed = window.confirm(
      `Permanently delete course "${course.title}" and all its videos, lessons, quizzes, and enrollments?`
    );
    if (!confirmed) return;

    const ok = await apiDelete(`/admin/courses/${course.id}`);
    if (!ok) {
      showAllCoursesFeedback("error", "Failed to delete course.");
      return;
    }

    if (selectedContentCourse?.id === course.id) {
      setSelectedContentCourse(null);
      setCourseVideos([]);
      setCourseQuizzes([]);
    }

    showAllCoursesFeedback("success", `Deleted "${course.title}".`);
    await fetchAllCourses();
    await fetchPublishedCourses();
    if (selectedInstructor) {
      await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    }
    await fetchActivityLogs();
  };

  // Loads lessons, videos, and quizzes for inspecting a selected course's content.
  const handleOpenCourseContent = async (course) => {
    setSelectedContentCourse(course);
    setContentFeedback({ type: "", text: "" });
    setIsLoadingContent(true);
    const data = await apiGet(`/admin/courses/${course.id}/content`);
    setIsLoadingContent(false);

    if (data && data.course) {
      setSelectedContentCourse(data.course);
      setCourseVideos(Array.isArray(data.videos) ? data.videos : []);
      setCourseQuizzes(Array.isArray(data.quizzes) ? data.quizzes : []);
    } else {
      setCourseVideos([]);
      setCourseQuizzes([]);
    }

    setTimeout(() => {
      contentPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Deletes an uploaded course video from the admin content inspector.
  const handleDeleteVideo = async (video) => {
    const confirmed = window.confirm(
      `Delete video "${video.title}" from "${selectedContentCourse?.title || "this course"}"?`
    );
    if (!confirmed) return;

    const ok = await apiDelete(`/admin/videos/${video.id}`);
    if (!ok) {
      showContentFeedback("error", "Failed to delete video.");
      return;
    }

    showContentFeedback("success", `Deleted video "${video.title}".`);
    setCourseVideos((prev) => prev.filter((v) => v.id !== video.id));
    await fetchAllCourses();
    if (selectedInstructor) {
      await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    }
    await fetchActivityLogs();
  };

  // Deletes a quiz and its student attempts from the admin content inspector.
  const handleDeleteQuiz = async (quiz) => {
    const confirmed = window.confirm(
      `Delete quiz "${quiz.title}" and its student attempts from "${selectedContentCourse?.title || "this course"}"?`
    );
    if (!confirmed) return;

    const ok = await apiDelete(`/admin/quizzes/${quiz.id}`);
    if (!ok) {
      showContentFeedback("error", "Failed to delete quiz.");
      return;
    }

    showContentFeedback("success", `Deleted quiz "${quiz.title}".`);
    setCourseQuizzes((prev) => prev.filter((q) => q.id !== quiz.id));
    await fetchAllCourses();
    if (selectedInstructor) {
      await fetchInstructorCourses(selectedInstructor.id, courseFilter);
    }
    await fetchActivityLogs();
  };

  // Loads enrollments and certificates for a selected student and scrolls into view.
  const handleOpenStudentEnrollments = async (student, scrollTarget = "enrollments") => {
    setSelectedStudent(student);
    setShowAllEnrollments(false);
    setSelectedCourseToGrant("");
    setEnrollmentFeedback({ type: "", text: "" });
    setCertificateFeedback({ type: "", text: "" });
    await Promise.all([fetchEnrollments(student.id), fetchStudentCertificates(student.id)]);
    setTimeout(() => {
      if (scrollTarget === "certificates" && certificatePanelRef.current) {
        certificatePanelRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        enrollmentPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 50);
  };

  // Loads and displays every student course enrollment across the platform.
  const handleOpenAllEnrollments = async () => {
    setSelectedStudent(null);
    setShowAllEnrollments(true);
    setStudentCertificates([]);
    setEnrollmentFeedback({ type: "", text: "" });
    setCertificateFeedback({ type: "", text: "" });
    await fetchEnrollments(null);
    setTimeout(() => {
      enrollmentPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Revokes and deletes a student's verified certificate after confirmation.
  const handleDeleteStudentCertificate = async (cert) => {
    const confirmed = window.confirm(
      `Delete certificate ${cert.certificateId} for "${cert.courseTitle}" earned by ${cert.studentName}? The student will receive an in-app notification and email advising them to contact the instructor if there is a misunderstanding.`
    );
    if (!confirmed) return;

    const ok = await apiDelete(`/admin/certificates/${cert.id}`);
    if (!ok) {
      showCertificateFeedback("error", "Failed to delete certificate.");
      return;
    }

    showCertificateFeedback(
      "success",
      `Deleted certificate ${cert.certificateId}. Student has been notified in-app and via email.`
    );
    if (selectedStudent) {
      await fetchStudentCertificates(selectedStudent.id);
    }
    await fetchActivityLogs();
  };

  // Grants a selected student enrollment access to a published course.
  const handleGrantStudentCourse = async (e) => {
    e.preventDefault();
    if (!selectedStudent || !selectedCourseToGrant) {
      showEnrollmentFeedback("error", "Please select a course to grant access.");
      return;
    }

    const res = await apiPost(`/admin/students/${selectedStudent.id}/enrollments`, {
      courseId: selectedCourseToGrant,
      hasAccess: true,
    });

    if (!res || !res.id) {
      showEnrollmentFeedback("error", res?.message || "Failed to grant course access.");
      return;
    }

    setSelectedCourseToGrant("");
    showEnrollmentFeedback("success", `Granted course access to ${selectedStudent.name}.`);
    await fetchEnrollments(selectedStudent.id);
  };

  // Toggles a student's active access permission on an existing enrollment.
  const handleToggleAccess = async (enrollment) => {
    const nextAccess = !enrollment.hasAccess;
    const res = await apiPatch(`/admin/enrollments/${enrollment.id}`, {
      hasAccess: nextAccess,
    });

    if (!res || !res.enrollment) {
      showEnrollmentFeedback("error", res?.message || "Failed to update course access.");
      return;
    }

    showEnrollmentFeedback("success", res.message || "Course access updated.");
    await fetchEnrollments(selectedStudent ? selectedStudent.id : null);
  };

  // Removes a student enrollment record after confirmation.
  const handleDeleteEnrollment = async (enrollment) => {
    const courseTitle = enrollment.courseId?.title || "this course";
    const confirmed = window.confirm(`Remove enrollment for "${courseTitle}"?`);
    if (!confirmed) return;

    const ok = await apiDelete(`/admin/enrollments/${enrollment.id}`);
    if (!ok) {
      showEnrollmentFeedback("error", "Failed to remove enrollment.");
      return;
    }

    showEnrollmentFeedback("success", "Enrollment removed.");
    await fetchEnrollments(selectedStudent ? selectedStudent.id : null);
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const nameMatch = (u.name || "").toLowerCase().includes(q);
      const emailMatch = (u.email || "").toLowerCase().includes(q);
      if (!nameMatch && !emailMatch) return false;
    }
    return true;
  });

  const filteredAllCourses = allCourses.filter((c) => {
    if (allCourseStatusFilter !== "all" && c.status !== allCourseStatusFilter) return false;
    if (allCourseCompletionFilter === "completed" && !c.isContentComplete) return false;
    if (allCourseCompletionFilter === "incomplete" && c.isContentComplete) return false;
    if (allCourseSearch.trim()) {
      const q = allCourseSearch.trim().toLowerCase();
      const titleMatch = (c.title || "").toLowerCase().includes(q);
      const catMatch = (c.category || "").toLowerCase().includes(q);
      const instMatch = (c.instructorId?.name || "").toLowerCase().includes(q);
      if (!titleMatch && !catMatch && !instMatch) return false;
    }
    return true;
  });

  const stats = {
    total: users.length,
    students: users.filter((u) => u.role === "student").length,
    instructors: users.filter((u) => u.role === "instructor").length,
    admins: users.filter((u) => u.role === "admin").length,
  };

  return (
    <main className="page-shell" style={{ maxWidth: "1240px" }}>
      <section className="course-masthead" style={{ marginBottom: "1.75rem" }}>
        <SilkBackground speed={1.1} />
        <div className="course-masthead-inner">
          <div className="pulse-beacon-pill is-dark" style={{ marginBottom: "0.75rem" }}>
            <span className="pulse-beacon-ring" aria-hidden="true" />
            <span>SYSTEM ADMINISTRATION · LIVE TELEMETRY</span>
          </div>
          <BlurText as="h1" text="Admin Account Panel" className="masthead-title" />
          <p className="masthead-desc">
            Manage user accounts, course statuses, videos, quizzes, student enrollments, and certificates on LearnFlow.
          </p>
        </div>
      </section>

      <section className="admin-stats-grid" aria-label="Account summary">
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">
            <span className="pulse-beacon-dot" aria-hidden="true" /> Total Accounts
          </span>
          <strong className="admin-stat-value">
            <CountUp to={stats.total} />
          </strong>
        </SpotlightCard>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">Students</span>
          <strong className="admin-stat-value">
            <CountUp to={stats.students} />
          </strong>
        </SpotlightCard>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">Instructors</span>
          <strong className="admin-stat-value">
            <CountUp to={stats.instructors} />
          </strong>
        </SpotlightCard>
        <SpotlightCard as="div" theme="light" spotlightColor="#1F3FB0" intensity={0.11} borderGlow={0.6} className="admin-stat-card bento-admin-kpi">
          <span className="admin-stat-label">Admins</span>
          <strong className="admin-stat-value">
            <CountUp to={stats.admins} />
          </strong>
        </SpotlightCard>
      </section>

      <div className="admin-tab-bar" role="tablist" aria-label="Admin workspace tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "management"}
          className={`button ${activeTab === "management" ? "" : "secondary"}`}
          onClick={() => setSearchParams({})}
        >
          Platform Management
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reports"}
          className={`button ${activeTab === "reports" ? "" : "secondary"}`}
          onClick={() => setSearchParams({ tab: "reports" })}
        >
          Contact Reports
          {contactReports.filter((r) => r.status === "open").length > 0 && (
            <span className="admin-tab-count">
              {contactReports.filter((r) => r.status === "open").length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "reports" ? (
        <AdminReportsTab
          reports={contactReports}
          isLoading={isLoadingReports}
          onRefresh={fetchContactReports}
        />
      ) : (
        <>
      <section className="panel-card" style={{ marginTop: "1.5rem" }}>
        <div className="admin-toolbar">
          <input
            type="search"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search accounts"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
          >
            <option value="all">All Roles</option>
            <option value="student">Students</option>
            <option value="instructor">Instructors</option>
            <option value="admin">Admins</option>
          </select>
          <div className="admin-row-actions">
            <button
              type="button"
              className="button secondary"
              onClick={handleOpenAllEnrollments}
            >
              All Enrollments
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={fetchUsers}
              disabled={isLoading}
            >
              {isLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {feedback.text && (
          <div
            className={feedback.type === "error" ? "error-banner" : "success-message"}
            style={{ marginTop: "1rem", marginBottom: "1rem" }}
            role="status"
          >
            <p style={{ margin: 0 }}>{feedback.text}</p>
          </div>
        )}

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Verified</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="placeholder-text">
                    Loading accounts...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="placeholder-text">
                    No matching accounts found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = String(user.id) === String(currentUser?.id);
                  const draft = draftEdits[user.id] || {
                    name: user.name,
                    role: user.role,
                    isVerified: user.isVerified !== false,
                  };
                  const isDirty =
                    draft.name !== user.name ||
                    draft.role !== user.role ||
                    Boolean(draft.isVerified) !== (user.isVerified !== false);

                  return (
                    <tr key={user.id}>
                      <td>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) => handleDraftChange(user.id, "name", e.target.value)}
                          aria-label={`Name for ${user.email}`}
                        />
                      </td>
                      <td>
                        <span>{user.email}</span>
                        {isSelf && (
                          <span className="badge badge-published" style={{ marginLeft: "0.5rem" }}>
                            You
                          </span>
                        )}
                      </td>
                      <td>
                        <select
                          value={draft.role}
                          disabled={isSelf}
                          onChange={(e) => handleDraftChange(user.id, "role", e.target.value)}
                          aria-label={`Role for ${user.email}`}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={draft.isVerified ? "true" : "false"}
                          disabled={isSelf}
                          onChange={(e) =>
                            handleDraftChange(user.id, "isVerified", e.target.value === "true")
                          }
                          aria-label={`Verification status for ${user.email}`}
                        >
                          <option value="true">Verified</option>
                          <option value="false">Unverified</option>
                        </select>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          {user.role === "instructor" && (
                            <button
                              type="button"
                              className="button secondary admin-role-btn"
                              onClick={() => handleOpenInstructorCourses(user)}
                            >
                              Courses
                            </button>
                          )}
                          {user.role === "student" && (
                            <>
                              <button
                                type="button"
                                className="button secondary"
                                onClick={() => handleOpenStudentEnrollments(user, "enrollments")}
                              >
                                Enrollments
                              </button>
                              <button
                                type="button"
                                className="button secondary"
                                onClick={() => handleOpenStudentEnrollments(user, "certificates")}
                              >
                                Certificates
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="button"
                            disabled={!isDirty || busyId === user.id}
                            onClick={() => handleSaveUser(user.id)}
                          >
                            {busyId === user.id ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            className="button danger-btn"
                            disabled={isSelf || busyId === user.id}
                            onClick={() => handleDeleteUser(user)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* COURSE, VIDEO & QUIZ MANAGEMENT */}
      <section className="panel-card" style={{ marginTop: "2rem" }} aria-labelledby="allCoursesHeading">
        <div className="section-header-row" style={{ marginBottom: "1rem" }}>
          <div>
            <p className="eyebrow">Curriculum &amp; Moderation</p>
            <h2 id="allCoursesHeading" style={{ margin: 0 }}>
              Courses, Videos &amp; Quizzes
            </h2>
          </div>
          <button
            type="button"
            className="button secondary"
            onClick={fetchAllCourses}
            disabled={isLoadingAllCourses}
          >
            {isLoadingAllCourses ? "Refreshing..." : "Refresh Courses"}
          </button>
        </div>

        <div className="admin-toolbar-courses">
          <input
            type="search"
            placeholder="Search courses by title, category, or instructor..."
            value={allCourseSearch}
            onChange={(e) => setAllCourseSearch(e.target.value)}
            aria-label="Search courses"
          />
          <select
            value={allCourseStatusFilter}
            onChange={(e) => setAllCourseStatusFilter(e.target.value)}
            aria-label="Filter courses by publish status"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <select
            value={allCourseCompletionFilter}
            onChange={(e) => setAllCourseCompletionFilter(e.target.value)}
            aria-label="Filter courses by completion status"
          >
            <option value="all">All Completion</option>
            <option value="completed">Completed</option>
            <option value="incomplete">Not Completed</option>
          </select>
        </div>

        {allCoursesFeedback.text && (
          <div
            className={allCoursesFeedback.type === "error" ? "error-banner" : "success-message"}
            style={{ marginTop: "1rem" }}
            role="status"
          >
            <p style={{ margin: 0 }}>{allCoursesFeedback.text}</p>
          </div>
        )}

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Instructor</th>
                <th>Visibility</th>
                <th>Completion Status</th>
                <th>Content</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingAllCourses && allCourses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="placeholder-text">
                    Loading courses...
                  </td>
                </tr>
              ) : filteredAllCourses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="placeholder-text">
                    No matching courses found.
                  </td>
                </tr>
              ) : (
                filteredAllCourses.map((course) => (
                  <tr key={course.id}>
                    <td>
                      <strong>{course.title}</strong>
                      <br />
                      <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                        {course.category}
                      </span>
                    </td>
                    <td>
                      {course.instructorId?.name || "Unknown"}
                      {course.instructorId?.email && (
                        <>
                          <br />
                          <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                            {course.instructorId.email}
                          </span>
                        </>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          course.status === "published" ? "badge-published" : "badge-draft"
                        }`}
                      >
                        {course.status}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          course.isContentComplete ? "badge-published" : "badge-draft"
                        }`}
                      >
                        {course.isContentComplete ? "Completed" : "Not Completed"}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {course.videoCount || 0} video{course.videoCount === 1 ? "" : "s"} ·{" "}
                      {course.quizCount || 0} quiz{course.quizCount === 1 ? "" : "zes"}
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="button secondary"
                          onClick={() => handleToggleCourseCompletion(course, "global")}
                        >
                          {course.isContentComplete ? "Mark Not Completed" : "Mark Completed"}
                        </button>
                        <button
                          type="button"
                          className="button secondary"
                          onClick={() => handleToggleCoursePublishStatus(course, "global")}
                        >
                          {course.status === "published" ? "Set Draft" : "Publish"}
                        </button>
                        <button
                          type="button"
                          className="button"
                          onClick={() => handleOpenCourseContent(course)}
                        >
                          Videos &amp; Quizzes
                        </button>
                        <button
                          type="button"
                          className="button danger-btn"
                          onClick={() => handleDeleteCourseGlobal(course)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {selectedContentCourse && (
          <div ref={contentPanelRef} className="admin-content-drawer">
            <div className="admin-course-header">
              <div>
                <p className="eyebrow">Course Content Moderation</p>
                <h3 style={{ margin: 0 }}>
                  {selectedContentCourse.title}{" "}
                  <span className="placeholder-text" style={{ fontSize: "0.9rem", fontWeight: 500 }}>
                    ({selectedContentCourse.category})
                  </span>
                </h3>
              </div>
              <div className="admin-row-actions">
                <Link
                  to={`/course-details?id=${encodeURIComponent(selectedContentCourse.id)}`}
                  className="button secondary"
                >
                  Open Course
                </Link>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    setSelectedContentCourse(null);
                    setCourseVideos([]);
                    setCourseQuizzes([]);
                  }}
                >
                  Close Content
                </button>
              </div>
            </div>

            {contentFeedback.text && (
              <div
                className={contentFeedback.type === "error" ? "error-banner" : "success-message"}
                style={{ marginTop: "1rem" }}
                role="status"
              >
                <p style={{ margin: 0 }}>{contentFeedback.text}</p>
              </div>
            )}

            {isLoadingContent ? (
              <p className="placeholder-text" style={{ marginTop: "1rem" }}>
                Loading course videos and quizzes...
              </p>
            ) : (
              <div className="admin-content-grid">
                <div className="admin-content-box">
                  <h4 style={{ margin: 0 }}>Videos ({courseVideos.length})</h4>
                  {courseVideos.length === 0 ? (
                    <p className="placeholder-text" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
                      No videos uploaded in this course.
                    </p>
                  ) : (
                    <ul className="admin-content-list">
                      {courseVideos.map((video) => (
                        <li key={video.id} className="admin-content-item">
                          <div>
                            <strong>{video.title}</strong>
                            <br />
                            <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                              {video.isPublished ? "Published" : "Draft"}
                              {video.fileSize
                                ? ` · ${(video.fileSize / (1024 * 1024)).toFixed(1)} MB`
                                : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="button danger-btn"
                            style={{ padding: "0.4rem 0.85rem", fontSize: "0.82rem" }}
                            onClick={() => handleDeleteVideo(video)}
                          >
                            Delete Video
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="admin-content-box">
                  <h4 style={{ margin: 0 }}>Quizzes ({courseQuizzes.length})</h4>
                  {courseQuizzes.length === 0 ? (
                    <p className="placeholder-text" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
                      No quizzes created in this course.
                    </p>
                  ) : (
                    <ul className="admin-content-list">
                      {courseQuizzes.map((quiz) => (
                        <li key={quiz.id} className="admin-content-item">
                          <div>
                            <strong>{quiz.title}</strong>
                            <br />
                            <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                              {quiz.moduleTitle || "Module 1"} · {(quiz.questions || []).length} question
                              {(quiz.questions || []).length === 1 ? "" : "s"} ·{" "}
                              {quiz.isPublished ? "Published" : "Draft"}
                            </span>
                          </div>
                          <div className="admin-row-actions">
                            <Link
                              to={`/quiz/${encodeURIComponent(quiz.id)}`}
                              className="button secondary"
                              style={{ padding: "0.4rem 0.85rem", fontSize: "0.82rem", height: "auto" }}
                            >
                              Attempt Quiz
                            </Link>
                            <button
                              type="button"
                              className="button danger-btn"
                              style={{ padding: "0.4rem 0.85rem", fontSize: "0.82rem" }}
                              onClick={() => handleDeleteQuiz(quiz)}
                            >
                              Delete Quiz
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {selectedInstructor && (
        <section
          ref={coursePanelRef}
          className="panel-card"
          style={{ marginTop: "2rem" }}
          aria-label={`Courses for ${selectedInstructor.name}`}
        >
          <div className="admin-course-header">
            <div>
              <p className="eyebrow">Instructor Courses</p>
              <h2 style={{ margin: 0 }}>
                {selectedInstructor.name}{" "}
                <span className="placeholder-text" style={{ fontSize: "0.95rem", fontWeight: 500 }}>
                  ({selectedInstructor.email})
                </span>
              </h2>
            </div>
            <div className="admin-row-actions">
              <button
                type="button"
                className={`button ${courseFilter === "published" ? "" : "secondary"}`}
                onClick={() => handleCourseFilterChange("published")}
              >
                Published Only
              </button>
              <button
                type="button"
                className={`button ${courseFilter === "all" ? "" : "secondary"}`}
                onClick={() => handleCourseFilterChange("all")}
              >
                All Courses
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setSelectedInstructor(null);
                  setInstructorCourses([]);
                }}
              >
                Close
              </button>
            </div>
          </div>

          {courseFeedback.text && (
            <div
              className={courseFeedback.type === "error" ? "error-banner" : "success-message"}
              style={{ marginTop: "1rem" }}
              role="status"
            >
              <p style={{ margin: 0 }}>{courseFeedback.text}</p>
            </div>
          )}

          <form className="admin-course-form" onSubmit={handleAddCourseForInstructor}>
            <h3>Add Course for {selectedInstructor.name}</h3>
            <div className="admin-course-form-grid">
              <div className="field-group">
                <label htmlFor="adminCourseTitle">Course Title</label>
                <input
                  id="adminCourseTitle"
                  type="text"
                  placeholder="e.g. Advanced Algorithms"
                  value={courseForm.title}
                  onChange={(e) => setCourseForm((prev) => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="field-group">
                <label htmlFor="adminCourseCategory">Category</label>
                <select
                  id="adminCourseCategory"
                  value={courseForm.category}
                  onChange={(e) => setCourseForm((prev) => ({ ...prev, category: e.target.value }))}
                >
                  <option value="">Select category</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="adminCourseStatus">Status</label>
                <select
                  id="adminCourseStatus"
                  value={courseForm.status}
                  onChange={(e) => setCourseForm((prev) => ({ ...prev, status: e.target.value }))}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
            <div className="field-group">
              <label htmlFor="adminCourseDesc">Description</label>
              <textarea
                id="adminCourseDesc"
                placeholder="Course description..."
                value={courseForm.description}
                onChange={(e) => setCourseForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>
            <button type="submit" className="button" disabled={isSubmittingCourse}>
              {isSubmittingCourse ? "Adding Course..." : "Add Course"}
            </button>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Visibility</th>
                  <th>Completion</th>
                  <th>Description</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingCourses ? (
                  <tr>
                    <td colSpan={6} className="placeholder-text">
                      Loading instructor courses...
                    </td>
                  </tr>
                ) : instructorCourses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="placeholder-text">
                      No {courseFilter === "published" ? "published " : ""}courses found for this instructor.
                    </td>
                  </tr>
                ) : (
                  instructorCourses.map((course) => (
                    <tr key={course.id}>
                      <td>
                        <strong>{course.title}</strong>
                      </td>
                      <td>{course.category}</td>
                      <td>
                        <span
                          className={`badge ${
                            course.status === "published" ? "badge-published" : "badge-draft"
                          }`}
                        >
                          {course.status}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            course.isContentComplete ? "badge-published" : "badge-draft"
                          }`}
                        >
                          {course.isContentComplete ? "Completed" : "Not Completed"}
                        </span>
                      </td>
                      <td>{course.description || "—"}</td>
                      <td>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="button secondary"
                            onClick={() => handleToggleCourseCompletion(course, "instructor")}
                          >
                            {course.isContentComplete ? "Mark Not Completed" : "Mark Completed"}
                          </button>
                          <button
                            type="button"
                            className="button secondary"
                            onClick={() => handleOpenCourseContent(course)}
                          >
                            Videos &amp; Quizzes
                          </button>
                          <button
                            type="button"
                            className="button danger-btn"
                            onClick={() => handleDeleteInstructorCourse(course)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(selectedStudent || showAllEnrollments) && (
        <section
          ref={enrollmentPanelRef}
          className="panel-card"
          style={{ marginTop: "2rem" }}
          aria-label="Student Enrollments and Course Access"
        >
          <div className="admin-course-header">
            <div>
              <p className="eyebrow">Course Access Control</p>
              <h2 style={{ margin: 0 }}>
                {selectedStudent
                  ? `Enrollments: ${selectedStudent.name} (${selectedStudent.email})`
                  : "All Student Enrollments"}
              </h2>
            </div>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setSelectedStudent(null);
                setShowAllEnrollments(false);
                setEnrollments([]);
                setStudentCertificates([]);
              }}
            >
              Close
            </button>
          </div>

          {enrollmentFeedback.text && (
            <div
              className={enrollmentFeedback.type === "error" ? "error-banner" : "success-message"}
              style={{ marginTop: "1rem" }}
              role="status"
            >
              <p style={{ margin: 0 }}>{enrollmentFeedback.text}</p>
            </div>
          )}

          {selectedStudent && (
            <form className="admin-course-form" onSubmit={handleGrantStudentCourse}>
              <h3>Grant Course Access to {selectedStudent.name}</h3>
              <div className="admin-toolbar" style={{ gridTemplateColumns: "1fr auto" }}>
                <select
                  value={selectedCourseToGrant}
                  onChange={(e) => setSelectedCourseToGrant(e.target.value)}
                  aria-label="Select course to grant access"
                >
                  <option value="">Select a published course...</option>
                  {publishedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.category})
                    </option>
                  ))}
                </select>
                <button type="submit" className="button">
                  Grant Access
                </button>
              </div>
            </form>
          )}

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  {!selectedStudent && <th>Student</th>}
                  <th>Course</th>
                  <th>Category</th>
                  <th>Course Access</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingEnrollments ? (
                  <tr>
                    <td colSpan={selectedStudent ? 4 : 5} className="placeholder-text">
                      Loading enrollments...
                    </td>
                  </tr>
                ) : enrollments.length === 0 ? (
                  <tr>
                    <td colSpan={selectedStudent ? 4 : 5} className="placeholder-text">
                      No enrollments found.
                    </td>
                  </tr>
                ) : (
                  enrollments.map((enrollment) => {
                    const studentInfo = enrollment.studentId;
                    const courseInfo = enrollment.courseId;
                    return (
                      <tr key={enrollment.id}>
                        {!selectedStudent && (
                          <td>
                            <strong>{studentInfo?.name || "Unknown"}</strong>
                            <br />
                            <span className="placeholder-text" style={{ fontSize: "0.82rem" }}>
                              {studentInfo?.email || ""}
                            </span>
                          </td>
                        )}
                        <td>
                          <strong>{courseInfo?.title || "Deleted Course"}</strong>
                        </td>
                        <td>{courseInfo?.category || "—"}</td>
                        <td>
                          <span
                            className={`badge ${
                              enrollment.hasAccess ? "badge-published" : "badge-draft"
                            }`}
                          >
                            {enrollment.hasAccess ? "Active" : "Revoked"}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="button secondary"
                              onClick={() => handleToggleAccess(enrollment)}
                            >
                              {enrollment.hasAccess ? "Revoke Access" : "Grant Access"}
                            </button>
                            <button
                              type="button"
                              className="button danger-btn"
                              onClick={() => handleDeleteEnrollment(enrollment)}
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {selectedStudent && (
            <div
              ref={certificatePanelRef}
              style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px solid var(--gray)" }}
            >
              <div className="admin-course-header" style={{ marginBottom: "1rem" }}>
                <div>
                  <p className="eyebrow">Certificate Moderation</p>
                  <h3 style={{ margin: 0 }}>
                    Earned Certificates for {selectedStudent.name}
                  </h3>
                </div>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => fetchStudentCertificates(selectedStudent.id)}
                  disabled={isLoadingCertificates}
                >
                  {isLoadingCertificates ? "Refreshing..." : "Refresh Certificates"}
                </button>
              </div>

              {certificateFeedback.text && (
                <div
                  className={certificateFeedback.type === "error" ? "error-banner" : "success-message"}
                  style={{ marginBottom: "1rem" }}
                  role="status"
                >
                  <p style={{ margin: 0 }}>{certificateFeedback.text}</p>
                </div>
              )}

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Certificate ID</th>
                      <th>Course</th>
                      <th>Instructor</th>
                      <th>Issued On</th>
                      <th className="actions-col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoadingCertificates ? (
                      <tr>
                        <td colSpan={5} className="placeholder-text">
                          Loading certificates...
                        </td>
                      </tr>
                    ) : studentCertificates.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="placeholder-text">
                          This student has no issued certificates.
                        </td>
                      </tr>
                    ) : (
                      studentCertificates.map((cert) => (
                        <tr key={cert.id}>
                          <td>
                            <code>{cert.certificateId}</code>
                          </td>
                          <td>
                            <strong>{cert.courseTitle}</strong>
                            <br />
                            <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                              {cert.courseCategory || "General"}
                            </span>
                          </td>
                          <td>
                            {cert.courseId?.instructorId?.name || cert.instructorName || "Instructor"}
                            {cert.courseId?.instructorId?.email && (
                              <>
                                <br />
                                <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                                  {cert.courseId.instructorId.email}
                                </span>
                              </>
                            )}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {cert.issuedAt ? new Date(cert.issuedAt).toLocaleDateString() : "—"}
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="button danger-btn"
                                onClick={() => handleDeleteStudentCertificate(cert)}
                              >
                                Delete Certificate
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* AUDIT LOG VIEWER */}
      <section className="panel-card" style={{ marginTop: "2rem" }} aria-labelledby="auditLogHeading">
        <div className="section-header-row" style={{ marginBottom: "1.25rem" }}>
          <div>
            <p className="eyebrow">System Audit Trail</p>
            <h2 id="auditLogHeading" style={{ margin: 0 }}>
              Course Activity Logs
            </h2>
          </div>

          <div className="admin-logs-controls">
            <select
              aria-label="Filter activity logs by action"
              value={logActionFilter}
              onChange={(e) => setLogActionFilter(e.target.value)}
            >
              <option value="all">All Actions</option>
              <option value="COURSE_CREATED">Created</option>
              <option value="COURSE_UPDATED">Updated</option>
              <option value="COURSE_PUBLISHED">Published</option>
              <option value="COURSE_DELETED">Deleted</option>
            </select>
            <button
              type="button"
              className="button secondary"
              onClick={fetchActivityLogs}
              disabled={isLoadingLogs}
            >
              {isLoadingLogs ? "Refreshing..." : "Refresh Logs"}
            </button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table admin-logs-table">
            <thead>
              <tr>
                <th className="log-col-action">Action</th>
                <th className="log-col-course">Course Title</th>
                <th className="log-col-actor">Performed By</th>
                <th className="log-col-details">Details</th>
                <th className="log-col-time">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingLogs ? (
                <tr>
                  <td colSpan={5} className="placeholder-text">
                    Loading activity logs...
                  </td>
                </tr>
              ) : (
                (() => {
                  const filtered = activityLogs.filter(
                    (log) => logActionFilter === "all" || log.action === logActionFilter
                  );
                  if (filtered.length === 0) {
                    return (
                      <tr>
                        <td colSpan={5} className="placeholder-text">
                          No matching activity logs found.
                        </td>
                      </tr>
                    );
                  }
                  return filtered.map((log) => (
                    <tr key={log.id}>
                      <td className="log-col-action">
                        <span
                          className={`badge ${
                            log.action === "COURSE_PUBLISHED"
                              ? "badge-published"
                              : "badge-draft"
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="log-col-course">
                        <strong>{log.courseTitle}</strong>
                      </td>
                      <td className="log-col-actor">
                        {log.performedBy?.name || "Unknown"}
                        {log.performedBy?.email && (
                          <>
                            <br />
                            <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                              {log.performedBy.email}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="log-col-details">{log.details || "—"}</td>
                      <td className="log-col-time">
                        {log.timestamp
                          ? new Date(log.timestamp).toLocaleString()
                          : "—"}
                      </td>
                    </tr>
                  ));
                })()
              )}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}
    </main>
  );
}
