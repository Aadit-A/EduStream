const Notification = require("../models/Notification");
const Enrollment = require("../models/Enrollment");
const User = require("../models/User");
const { sendNewVideoEmail } = require("./emailService");

// Active SSE connections keyed by string userId
const sseClients = new Map();

function registerSseClient(userId, res) {
  const key = String(userId);
  if (!sseClients.has(key)) {
    sseClients.set(key, new Set());
  }
  sseClients.get(key).add(res);
}

function unregisterSseClient(userId, res) {
  const key = String(userId);
  const set = sseClients.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    sseClients.delete(key);
  }
}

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

module.exports = {
  registerSseClient,
  unregisterSseClient,
  pushSseEvent,
  notifyEnrolledStudentsOfVideo,
  notifyStudentsOfNewCourse,
  notifyEnrolledStudentsOfUpdate,
};
