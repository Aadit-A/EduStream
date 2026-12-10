const mongoose = require("mongoose");
const User = require("../models/User");
const Otp = require("../models/Otp");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const Video = require("../models/Video");
const Lesson = require("../models/Lesson");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const Progress = require("../models/Progress");
const Certificate = require("../models/Certificate");
const Notification = require("../models/Notification");
const ActivityLog = require("../models/ActivityLog");
const { deleteVideoFile } = require("../services/videoStorage");
const { notifyStudentOfCertificateRevocation } = require("../services/notificationService");
const appEvents = require("../events/appEvents");
const { sanitizeUser } = require("../utils/jwt");
const { invalidateCatalogCache } = require("../services/catalogCache");

const ALLOWED_ROLES = ["student", "instructor", "admin"];
const COURSE_STATUSES = ["draft", "published"];

/**
 * List all user accounts with optional role/search filtering
 * GET /admin/users
 */
const listAllUsers = async (req, res, next) => {
  try {
    const { role, search } = req.query;
    const filter = {};

    if (role && ALLOWED_ROLES.includes(role)) {
      filter.role = role;
    }

    if (search && typeof search === "string" && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
    return res.json(users);
  } catch (error) {
    return next(error);
  }
};

/**
 * Update a user's name, role, or verification status
 * PATCH /admin/users/:id
 */
const updateUserAccount = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const actorId = req.user?.sub || req.user?.id;
    const { name, role, isVerified } = req.body;

    const user = await User.findById(targetId);
    if (!user) {
      return res.status(404).json({ message: "User account not found." });
    }

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({ message: "Name must be at least 2 characters long." });
      }
      user.name = name.trim();
    }

    if (role !== undefined) {
      if (!ALLOWED_ROLES.includes(role)) {
        return res.status(400).json({ message: "Invalid role specified." });
      }
      if (String(targetId) === String(actorId) && role !== user.role) {
        return res.status(400).json({ message: "You cannot change your own admin role." });
      }
      user.role = role;
    }

    if (isVerified !== undefined) {
      if (typeof isVerified !== "boolean") {
        return res.status(400).json({ message: "isVerified must be a boolean." });
      }
      if (String(targetId) === String(actorId) && !isVerified) {
        return res.status(400).json({ message: "You cannot unverify your own admin account." });
      }
      user.isVerified = isVerified;
    }

    await user.save();
    appEvents.emit("admin:user_updated", { targetId: user.id, actorId, role: user.role });

    return res.json({
      user: {
        ...sanitizeUser(user),
        isVerified: user.isVerified,
        createdAt: user.createdAt,
      },
      message: "User account updated.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a user account and clean up any pending OTPs
 * DELETE /admin/users/:id
 */
const deleteUserAccount = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const actorId = req.user?.sub || req.user?.id;

    if (String(targetId) === String(actorId)) {
      return res.status(400).json({ message: "You cannot delete your own admin account." });
    }

    const user = await User.findByIdAndDelete(targetId);
    if (!user) {
      return res.status(404).json({ message: "User account not found." });
    }

    await Otp.deleteMany({ email: user.email });
    await Enrollment.deleteMany({ studentId: targetId });
    appEvents.emit("admin:user_deleted", { targetId, email: user.email, actorId });

    return res.json({ message: "User account deleted.", id: targetId });
  } catch (error) {
    return next(error);
  }
};

/**
 * List courses for a specific instructor (optionally filtered by status)
 * GET /admin/instructors/:instructorId/courses
 */
const listInstructorCourses = async (req, res, next) => {
  try {
    const { instructorId } = req.params;
    const { status } = req.query;

    const instructor = await User.findById(instructorId).select("-password");
    if (!instructor) {
      return res.status(404).json({ message: "Instructor account not found." });
    }
    if (instructor.role !== "instructor") {
      return res.status(400).json({ message: "Selected user is not an instructor." });
    }

    const filter = { instructorId };
    if (status && COURSE_STATUSES.includes(status)) {
      filter.status = status;
    }

    const courses = await Course.find(filter).sort({ createdAt: -1 });
    const courseIds = courses.map((c) => c._id);
    const [videoCounts, quizCounts] = await Promise.all([
      Video.aggregate([
        { $match: { courseId: { $in: courseIds } } },
        { $group: { _id: "$courseId", count: { $sum: 1 } } },
      ]),
      Quiz.aggregate([
        { $match: { courseId: { $in: courseIds } } },
        { $group: { _id: "$courseId", count: { $sum: 1 } } },
      ]),
    ]);
    const vMap = new Map(videoCounts.map((v) => [String(v._id), v.count]));
    const qMap = new Map(quizCounts.map((q) => [String(q._id), q.count]));

    const enriched = courses.map((c) => ({
      ...c.toJSON(),
      videoCount: vMap.get(String(c._id)) || 0,
      quizCount: qMap.get(String(c._id)) || 0,
    }));

    return res.json(enriched);
  } catch (error) {
    return next(error);
  }
};

/**
 * Create a course on behalf of a specific instructor
 * POST /admin/instructors/:instructorId/courses
 */
const createCourseForInstructor = async (req, res, next) => {
  try {
    const { instructorId } = req.params;
    const actorId = req.user?.sub || req.user?.id;
    const { title, category, description, status } = req.body;

    const instructor = await User.findById(instructorId);
    if (!instructor) {
      return res.status(404).json({ message: "Instructor account not found." });
    }
    if (instructor.role !== "instructor") {
      return res.status(400).json({ message: "Courses can only be added for an instructor account." });
    }

    if (!title || typeof title !== "string" || title.trim().length < 3) {
      return res.status(400).json({ message: "Course title must be at least 3 characters long." });
    }

    if (!category || typeof category !== "string" || !category.trim()) {
      return res.status(400).json({ message: "Course category is required." });
    }

    const assignedStatus = status || "published";
    if (!COURSE_STATUSES.includes(assignedStatus)) {
      return res.status(400).json({ message: "Status must be either 'draft' or 'published'." });
    }

    const course = await Course.create({
      instructorId,
      title: title.trim(),
      category: category.trim(),
      description: typeof description === "string" ? description.trim() : "",
      status: assignedStatus,
    });
    await invalidateCatalogCache();

    await ActivityLog.create({
      action: "COURSE_CREATED",
      courseId: course._id,
      courseTitle: course.title,
      performedBy: actorId,
    });
    appEvents.emit("course:created", course);

    if (assignedStatus === "published") {
      await ActivityLog.create({
        action: "COURSE_PUBLISHED",
        courseId: course._id,
        courseTitle: course.title,
        performedBy: actorId,
      });
      appEvents.emit("course:published", course);
    }

    return res.status(201).json(course);
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete any course from the Admin Panel
 * DELETE /admin/courses/:courseId
 */
const deleteCourseAsAdmin = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const actorId = req.user?.sub || req.user?.id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    await ActivityLog.create({
      action: "COURSE_DELETED",
      courseId: course._id,
      courseTitle: course.title,
      performedBy: actorId,
    });

    const courseVideos = await Video.find({ courseId });
    await Promise.all(courseVideos.map((v) => deleteVideoFile(v)));
    await Promise.all([
      Video.deleteMany({ courseId }),
      Lesson.deleteMany({ courseId }),
      Quiz.deleteMany({ courseId }),
      QuizAttempt.deleteMany({ courseId }),
      Progress.deleteMany({ courseId }),
      Notification.deleteMany({ courseId }),
      Enrollment.deleteMany({ courseId }),
      Course.findByIdAndDelete(courseId),
    ]);
    await invalidateCatalogCache();
    appEvents.emit("course:deleted", { id: courseId, title: course.title });

    return res.json({ message: "Course deleted successfully.", id: courseId });
  } catch (error) {
    return next(error);
  }
};

/**
 * List all courses across the platform with video & quiz counts
 * GET /admin/courses
 */
const listAllCourses = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && COURSE_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (search && typeof search === "string" && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { category: regex }];
    }

    const [courses, videoCounts, quizCounts] = await Promise.all([
      Course.find(filter).populate("instructorId", "name email role").sort({ createdAt: -1 }),
      Video.aggregate([{ $group: { _id: "$courseId", count: { $sum: 1 } } }]),
      Quiz.aggregate([{ $group: { _id: "$courseId", count: { $sum: 1 } } }]),
    ]);

    const vMap = new Map(videoCounts.map((v) => [String(v._id), v.count]));
    const qMap = new Map(quizCounts.map((q) => [String(q._id), q.count]));

    const enriched = courses.map((course) => ({
      ...course.toJSON(),
      videoCount: vMap.get(String(course._id)) || 0,
      quizCount: qMap.get(String(course._id)) || 0,
    }));

    return res.json(enriched);
  } catch (error) {
    return next(error);
  }
};

/**
 * Update a course's publish status or completion status as admin
 * PATCH /admin/courses/:courseId
 */
const updateCourseStatusAsAdmin = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const actorId = req.user?.sub || req.user?.id;
    const { status, isContentComplete } = req.body || {};

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const updatedFields = [];
    const wasPublished = course.status === "published";

    if (status !== undefined) {
      if (!COURSE_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Status must be either 'draft' or 'published'." });
      }
      if (course.status !== status) {
        course.status = status;
        updatedFields.push(`status (${status})`);
      }
    }

    if (isContentComplete !== undefined) {
      if (typeof isContentComplete !== "boolean") {
        return res.status(400).json({ message: "isContentComplete must be a boolean." });
      }
      if (Boolean(course.isContentComplete) !== isContentComplete) {
        course.isContentComplete = isContentComplete;
        updatedFields.push(`isContentComplete (${isContentComplete ? "completed" : "not completed"})`);
      }
    }

    if (updatedFields.length === 0) {
      const populated = await Course.findById(courseId).populate("instructorId", "name email role");
      return res.json({ course: populated, message: "No changes to course status." });
    }

    await course.save();
    await invalidateCatalogCache();

    const isPublishing = !wasPublished && course.status === "published";
    await ActivityLog.create({
      action: isPublishing ? "COURSE_PUBLISHED" : "COURSE_UPDATED",
      courseId: course._id,
      courseTitle: course.title,
      performedBy: actorId,
      details: isPublishing ? null : `Updated fields: ${updatedFields.join(", ")}`,
    });

    if (isPublishing) {
      appEvents.emit("course:published", course);
    }

    const populated = await Course.findById(courseId).populate("instructorId", "name email role");
    return res.json({
      course: populated,
      message: "Course status updated.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Get videos and quizzes inside a course for admin management
 * GET /admin/courses/:courseId/content
 */
const getCourseContentAsAdmin = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId).populate("instructorId", "name email role");
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const [videos, quizzes] = await Promise.all([
      Video.find({ courseId }).sort({ createdAt: -1 }),
      Quiz.find({ courseId }).sort({ createdAt: -1 }),
    ]);

    return res.json({ course, videos, quizzes });
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a video from any course as admin
 * DELETE /admin/videos/:videoId
 */
const deleteVideoAsAdmin = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const actorId = req.user?.sub || req.user?.id;

    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(404).json({ message: "Video not found." });
    }

    const course = await Course.findById(video.courseId);
    const linkedLessons = await Lesson.find({ videoId: video._id }).select("_id");
    const linkedLessonIds = linkedLessons.map((l) => l._id);

    await deleteVideoFile(video);
    await Promise.all([
      Notification.deleteMany({ videoId: video._id }),
      Lesson.deleteMany({ videoId: video._id }),
      Progress.updateMany(
        { courseId: video.courseId },
        {
          $pull: {
            completedVideoIds: video._id,
            ...(linkedLessonIds.length > 0
              ? { completedLessonIds: { $in: linkedLessonIds } }
              : {}),
          },
        }
      ),
      Video.findByIdAndDelete(video._id),
    ]);
    await invalidateCatalogCache();

    if (course) {
      await ActivityLog.create({
        action: "COURSE_UPDATED",
        courseId: course._id,
        courseTitle: course.title,
        performedBy: actorId,
        details: `Deleted video: ${video.title}`,
      });
    }

    return res.json({ message: "Video deleted successfully.", id: videoId });
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a quiz and its attempts from any course as admin
 * DELETE /admin/quizzes/:quizId
 */
const deleteQuizAsAdmin = async (req, res, next) => {
  try {
    const { quizId } = req.params;
    const actorId = req.user?.sub || req.user?.id;

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const course = await Course.findById(quiz.courseId);
    await Promise.all([
      Quiz.findByIdAndDelete(quiz._id),
      QuizAttempt.deleteMany({ quizId: quiz._id }),
    ]);

    if (course) {
      await ActivityLog.create({
        action: "COURSE_UPDATED",
        courseId: course._id,
        courseTitle: course.title,
        performedBy: actorId,
        details: `Deleted quiz: ${quiz.title}`,
      });
    }

    return res.json({ message: "Quiz deleted successfully.", id: quizId });
  } catch (error) {
    return next(error);
  }
};

/**
 * List certificates earned by a specific student
 * GET /admin/students/:studentId/certificates
 */
const listStudentCertificates = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const student = await User.findById(studentId).select("-password");
    if (!student) {
      return res.status(404).json({ message: "Student account not found." });
    }
    if (student.role !== "student") {
      return res.status(400).json({ message: "Selected user is not a student." });
    }

    const certificates = await Certificate.find({ studentId })
      .populate({
        path: "courseId",
        select: "title category instructorId",
        populate: { path: "instructorId", select: "name email" },
      })
      .sort({ issuedAt: -1 });

    return res.json(certificates);
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a student's certificate and notify + email the student to contact instructor if needed
 * DELETE /admin/certificates/:certificateId
 */
const deleteCertificateAsAdmin = async (req, res, next) => {
  try {
    const { certificateId } = req.params;
    const actorId = req.user?.sub || req.user?.id;

    const query = mongoose.Types.ObjectId.isValid(certificateId)
      ? { $or: [{ _id: certificateId }, { certificateId: String(certificateId).trim().toUpperCase() }] }
      : { certificateId: String(certificateId).trim().toUpperCase() };

    const cert = await Certificate.findOne(query)
      .populate("studentId", "name email role")
      .populate({
        path: "courseId",
        select: "title category instructorId",
        populate: { path: "instructorId", select: "name email" },
      });

    if (!cert) {
      return res.status(404).json({ message: "Certificate not found." });
    }

    await Certificate.findByIdAndDelete(cert._id);

    const courseId = cert.courseId?._id || cert.courseId;
    const courseTitle = cert.courseTitle || cert.courseId?.title || "Course";
    const instructorName = cert.courseId?.instructorId?.name || cert.instructorName || "Course Instructor";
    const instructorEmail = cert.courseId?.instructorId?.email || "";

    const notifyResult = await notifyStudentOfCertificateRevocation({
      student: cert.studentId,
      courseId,
      courseTitle,
      certificateCode: cert.certificateId,
      instructorName,
      instructorEmail,
    });

    if (courseId) {
      await ActivityLog.create({
        action: "COURSE_UPDATED",
        courseId,
        courseTitle,
        performedBy: actorId,
        details: `Deleted certificate ${cert.certificateId} for ${cert.studentName}`,
      });
    }

    return res.json({
      message: "Certificate deleted and student notified.",
      id: cert.id,
      emailSent: notifyResult.emailSent,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * List all enrollments across the platform (optional studentId / courseId filter)
 * GET /admin/enrollments
 */
const listAllEnrollments = async (req, res, next) => {
  try {
    const { studentId, courseId } = req.query;
    const filter = {};
    if (studentId) filter.studentId = studentId;
    if (courseId) filter.courseId = courseId;

    const enrollments = await Enrollment.find(filter)
      .populate("studentId", "name email role")
      .populate("courseId", "title category status instructorId")
      .sort({ createdAt: -1 });

    return res.json(enrollments);
  } catch (error) {
    return next(error);
  }
};

/**
 * List enrollments for a specific student
 * GET /admin/students/:studentId/enrollments
 */
const listStudentEnrollments = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const student = await User.findById(studentId).select("-password");
    if (!student) {
      return res.status(404).json({ message: "Student account not found." });
    }
    if (student.role !== "student") {
      return res.status(400).json({ message: "Selected user is not a student." });
    }

    const enrollments = await Enrollment.find({ studentId })
      .populate("courseId", "title category status instructorId")
      .sort({ createdAt: -1 });

    return res.json(enrollments);
  } catch (error) {
    return next(error);
  }
};

/**
 * Enroll a student in a course or grant access as admin
 * POST /admin/students/:studentId/enrollments
 */
const grantStudentEnrollment = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const { courseId, hasAccess = true } = req.body;
    const actorId = req.user?.sub || req.user?.id;

    const student = await User.findById(studentId);
    if (!student || student.role !== "student") {
      return res.status(404).json({ message: "Student account not found." });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const enrollment = await Enrollment.findOneAndUpdate(
      { studentId, courseId },
      { studentId, courseId, hasAccess: Boolean(hasAccess) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .populate("studentId", "name email role")
      .populate("courseId", "title category status");

    appEvents.emit("admin:enrollment_updated", {
      enrollmentId: enrollment.id,
      studentId,
      courseId,
      hasAccess: enrollment.hasAccess,
      actorId,
    });

    return res.status(201).json(enrollment);
  } catch (error) {
    return next(error);
  }
};

/**
 * Update a student's course access (grant or revoke)
 * PATCH /admin/enrollments/:enrollmentId
 */
const updateEnrollmentAccess = async (req, res, next) => {
  try {
    const { enrollmentId } = req.params;
    const { hasAccess } = req.body;
    const actorId = req.user?.sub || req.user?.id;

    if (typeof hasAccess !== "boolean") {
      return res.status(400).json({ message: "hasAccess must be a boolean." });
    }

    const enrollment = await Enrollment.findByIdAndUpdate(
      enrollmentId,
      { hasAccess },
      { new: true }
    )
      .populate("studentId", "name email role")
      .populate("courseId", "title category status");

    if (!enrollment) {
      return res.status(404).json({ message: "Enrollment record not found." });
    }

    appEvents.emit("admin:enrollment_updated", {
      enrollmentId: enrollment.id,
      hasAccess: enrollment.hasAccess,
      actorId,
    });

    return res.json({
      enrollment,
      message: `Course access ${hasAccess ? "granted" : "revoked"}.`,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a student's enrollment completely
 * DELETE /admin/enrollments/:enrollmentId
 */
const deleteEnrollmentAsAdmin = async (req, res, next) => {
  try {
    const { enrollmentId } = req.params;
    const actorId = req.user?.sub || req.user?.id;

    const deleted = await Enrollment.findByIdAndDelete(enrollmentId);
    if (!deleted) {
      return res.status(404).json({ message: "Enrollment record not found." });
    }

    appEvents.emit("admin:enrollment_deleted", { enrollmentId, actorId });
    return res.json({ message: "Enrollment removed.", id: enrollmentId });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  listAllUsers,
  updateUserAccount,
  deleteUserAccount,
  listAllCourses,
  listInstructorCourses,
  createCourseForInstructor,
  updateCourseStatusAsAdmin,
  deleteCourseAsAdmin,
  getCourseContentAsAdmin,
  deleteVideoAsAdmin,
  deleteQuizAsAdmin,
  listAllEnrollments,
  listStudentEnrollments,
  grantStudentEnrollment,
  updateEnrollmentAccess,
  deleteEnrollmentAsAdmin,
  listStudentCertificates,
  deleteCertificateAsAdmin,
};
