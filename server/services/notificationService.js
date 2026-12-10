const Notification = require("../models/Notification");
const Enrollment = require("../models/Enrollment");
const User = require("../models/User");
const {
  sendNewVideoEmail,
  sendCertificateRevokedEmail,
  sendAdminReportEmail,
} = require("./emailService");

// Active SSE connections keyed by string userId
const sseClients = new Map();

// Registers an active SSE response stream for a connected student.
function registerSseClient(userId, res) {
  const key = String(userId);
  if (!sseClients.has(key)) {
    sseClients.set(key, new Set());
  }
  sseClients.get(key).add(res);
}

// Removes a closed SSE connection from the student's active stream set.
function unregisterSseClient(userId, res) {
  const key = String(userId);
  const set = sseClients.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    sseClients.delete(key);
  }
}

// Pushes a real-time Server-Sent Event payload to a student's clients.
function pushSseEvent(userId, eventName, payload) {
  const set = sseClients.get(String(userId));
  if (!set || set.size === 0) return;

  const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of set) {
    try {
      res.write(serialized);
    } catch {
      // Connection closed; cleanup handled by 'close' listener
    }
  }
}

/**
 * Persists notifications, pushes real-time SSE alerts, and dispatches emails
 * to all enrolled students with active course access.
 */
async function notifyEnrolledStudentsOfVideo({ course, video }) {
  const enrollments = await Enrollment.find({
    courseId: course._id || course.id,
    hasAccess: true,
  }).populate("studentId", "name email");

  if (!enrollments.length) return { notifiedCount: 0 };

  const title = `New Video in ${course.title}`;
  const message = `"${video.title}" has been published in ${course.title}.`;

  const docsToInsert = enrollments
    .filter((e) => e.studentId && e.studentId._id)
    .map((e) => ({
      userId: e.studentId._id,
      courseId: course._id || course.id,
      videoId: video._id || video.id,
      title,
      message,
      isRead: false,
    }));

  if (!docsToInsert.length) return { notifiedCount: 0 };

  const inserted = await Notification.insertMany(docsToInsert);

  // 1. Instant SSE push
  for (const notif of inserted) {
    pushSseEvent(notif.userId, "video_uploaded", notif.toJSON());
  }

  // 2. Asynchronous Gmail SMTP alert (non-blocking for upload response)
  Promise.allSettled(
    enrollments
      .filter((e) => e.studentId?.email)
      .map((e) =>
        sendNewVideoEmail({
          to: e.studentId.email,
          name: e.studentId.name,
          courseTitle: course.title,
          videoTitle: video.title,
          courseId: String(course._id || course.id),
        })
      )
  ).then((results) => {
    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length > 0) {
      console.warn(`[EMAIL WARN] ${failed.length} video notification email(s) failed to send.`);
    }
  });

  return { notifiedCount: inserted.length };
}

/**
 * Notifies all verified students when a new course is published.
 */
async function notifyStudentsOfNewCourse({ course }) {
  const students = await User.find({ role: "student", isVerified: true }).select("_id");
  if (!students.length) return { notifiedCount: 0 };

  const docs = students.map((s) => ({
    userId: s._id,
    courseId: course._id || course.id,
    title: `New Course Published: ${course.title}`,
    message: `A new ${course.category || "course"} course "${course.title}" is now available to enroll.`,
    isRead: false,
  }));

  const inserted = await Notification.insertMany(docs);
  for (const notif of inserted) {
    pushSseEvent(notif.userId, "course_alert", notif.toJSON());
  }
  return { notifiedCount: inserted.length };
}

/**
 * Notifies all active enrolled students when a new lesson, reading, or quiz is added.
 */
async function notifyEnrolledStudentsOfUpdate({ course, title, message, videoId = null }) {
  const enrollments = await Enrollment.find({
    courseId: course._id || course.id,
    hasAccess: true,
  }).select("studentId");

  if (!enrollments.length) return { notifiedCount: 0 };

  const docs = enrollments
    .filter((e) => e.studentId)
    .map((e) => ({
      userId: e.studentId,
      courseId: course._id || course.id,
      ...(videoId ? { videoId } : {}),
      title,
      message,
      isRead: false,
    }));

  if (!docs.length) return { notifiedCount: 0 };

  const inserted = await Notification.insertMany(docs);
  for (const notif of inserted) {
    pushSseEvent(notif.userId, "course_alert", notif.toJSON());
  }
  return { notifiedCount: inserted.length };
}

/**
 * Notifies a student via in-app notification, live SSE push, and email
 * when an admin deletes their certificate, advising them to contact the instructor.
 */
async function notifyStudentOfCertificateRevocation({
  student,
  courseId,
  courseTitle,
  certificateCode,
  instructorName,
  instructorEmail,
}) {
  const studentId = student?._id || student?.id || student;
  const resolvedCourseTitle = courseTitle || "Course";
  const resolvedInstructorName = instructorName || "your instructor";
  const contactText = instructorEmail
    ? `${resolvedInstructorName} (${instructorEmail})`
    : resolvedInstructorName;

  let notification = null;
  if (studentId && courseId) {
    notification = await Notification.create({
      userId: studentId,
      courseId,
      type: "certificate",
      title: `Certificate Removed: ${resolvedCourseTitle}`,
      message: `Your certificate${certificateCode ? ` (${certificateCode})` : ""} for "${resolvedCourseTitle}" was removed by an administrator. Please contact your instructor (${contactText}) if there is a misunderstanding.`,
      isRead: false,
    });
    pushSseEvent(studentId, "course_alert", notification.toJSON());
  }

  let emailSent = false;
  if (student?.email) {
    try {
      await sendCertificateRevokedEmail({
        to: student.email,
        name: student.name,
        courseTitle: resolvedCourseTitle,
        certificateCode,
        instructorName: resolvedInstructorName,
        instructorEmail,
      });
      emailSent = true;
    } catch (emailErr) {
      console.error(
        `[EMAIL ERROR] Failed to send certificate removal email to ${student.email}:`,
        emailErr.message
      );
    }
  }

  return { notification, emailSent };
}

/**
 * Notifies all admins via in-app notification, live SSE push, and email
 * when a new Contact Us report / complaint is filed.
 */
async function notifyAdminsOfContactReport({ report }) {
  const admins = await User.find({ role: "admin" }).select("_id name email");
  if (!admins.length) return { notifiedCount: 0 };

  const preview =
    report.message.length > 140 ? `${report.message.slice(0, 140)}...` : report.message;

  const docs = admins.map((admin) => ({
    userId: admin._id,
    courseId: null,
    type: "contact_report",
    link: "/admin?tab=reports",
    title: `New ${report.category}: ${report.subject}`,
    message: `From ${report.name} (${report.email}) — ${preview}`,
    isRead: false,
  }));

  const inserted = await Notification.insertMany(docs);
  for (const notif of inserted) {
    pushSseEvent(notif.userId, "admin_alert", notif.toJSON());
  }

  Promise.allSettled(
    admins
      .filter((a) => a.email)
      .map((a) =>
        sendAdminReportEmail({
          to: a.email,
          adminName: a.name,
          reporterName: report.name,
          reporterEmail: report.email,
          category: report.category,
          subject: report.subject,
          message: report.message,
        })
      )
  ).then((results) => {
    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length > 0) {
      console.warn(`[EMAIL WARN] ${failed.length} admin report alert email(s) failed to send.`);
    }
  });

  return { notifiedCount: inserted.length };
}

module.exports = {
  registerSseClient,
  unregisterSseClient,
  pushSseEvent,
  notifyEnrolledStudentsOfVideo,
  notifyStudentsOfNewCourse,
  notifyEnrolledStudentsOfUpdate,
  notifyStudentOfCertificateRevocation,
  notifyAdminsOfContactReport,
};
