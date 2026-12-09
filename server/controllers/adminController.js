const User = require("../models/User");
const Otp = require("../models/Otp");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const Video = require("../models/Video");
const Notification = require("../models/Notification");
const ActivityLog = require("../models/ActivityLog");
const { deleteVideoFile } = require("../services/videoStorage");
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
    return res.json(courses);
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
    await Video.deleteMany({ courseId });
    await Notification.deleteMany({ courseId });
    await Enrollment.deleteMany({ courseId });
    await Course.findByIdAndDelete(courseId);
    await invalidateCatalogCache();
    appEvents.emit("course:deleted", { id: courseId, title: course.title });

    return res.json({ message: "Course deleted successfully.", id: courseId });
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
  listInstructorCourses,
  createCourseForInstructor,
  deleteCourseAsAdmin,
  listAllEnrollments,
  listStudentEnrollments,
  grantStudentEnrollment,
  updateEnrollmentAccess,
  deleteEnrollmentAsAdmin,
};
