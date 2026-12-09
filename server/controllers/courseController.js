const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const Progress = require("../models/Progress");
const Video = require("../models/Video");
const Notification = require("../models/Notification");
const ActivityLog = require("../models/ActivityLog");
const { deleteVideoFile } = require("../services/videoStorage");
const { notifyStudentsOfNewCourse } = require("../services/notificationService");
const appEvents = require("../events/appEvents");
const {
  readCatalogCache,
  writeCatalogCache,
  invalidateCatalogCache,
} = require("../services/catalogCache");

// Get all courses with published video counts, visibility filtering, and search/category filters
const getAllCourses = async (req, res, next) => {
  try {
    const canCache =
    !req.user &&
    !req.get("authorization") &&
    Object.keys(req.query).length === 0;

  const cached = canCache ? await readCatalogCache() : null;

  if (cached?.courses != null) {
    return res.set("X-Catalog-Cache", "HIT").json(cached.courses);
  }
    const query = {};
    const role = req.user?.role;
    const userId = req.user?.sub || req.user?.id;

    // Hide draft courses from public/student callers
    if (role === "admin") {
      // Admin can see all courses
    } else if (role === "instructor" && userId) {
      query.$or = [{ status: "published" }, { instructorId: userId }];
    } else {
      query.status = "published";
    }

    if (req.query.category && req.query.category !== "all") {
      query.category = req.query.category;
    }

    if (req.query.search && String(req.query.search).trim()) {
      const escaped = String(req.query.search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      query.$and = query.$and || [];
      query.$and.push({ $or: [{ title: regex }, { description: regex }, { category: regex }] });
    }

    const [courses, videoCounts] = await Promise.all([
      Course.find(query),
      Video.aggregate([
        { $match: { isPublished: true } },
        { $group: { _id: "$courseId", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(videoCounts.map((v) => [String(v._id), v.count]));
    const enriched = courses.map((course) => {
      const json = course.toJSON();
      json.publishedVideoCount = countMap.get(String(course._id)) || 0;
      return json;
    });

    if (cached) {
      await writeCatalogCache(cached.key, enriched);
    }

    return res
      .set("X-Catalog-Cache", cached ? "MISS" : "BYPASS")
      .json(enriched);
  } catch (error) {
    next(error);
  }
};

// Get a single course with full instructor details (uses populate)
const getCourseById = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id).populate("instructorId", "name email role");

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    res.json(course);
  } catch (error) {
    next(error);
  }
};

// Create a new course (saves as draft by default) and logs activity
const createCourse = async (req, res, next) => {
  try {
    const { instructorId, title, category, description, status } = req.body;
    const effectiveInstructorId = req.user ? (req.user.sub || req.user.id) : instructorId;
    
    const course = await Course.create({
      instructorId: effectiveInstructorId,
      title,
      category,
      description,
      status: status || "draft",
    });
    await invalidateCatalogCache();
    // Log the course creation in ActivityLog
    await ActivityLog.create({
      action: "COURSE_CREATED",
      courseId: course._id,
      courseTitle: course.title,
      performedBy: effectiveInstructorId,
    });
    
    appEvents.emit("course:created", course);
    if (course.status === "published") {
      notifyStudentsOfNewCourse({ course }).catch(() => {});
    }
    res.status(201).json(course);
  } catch (error) {
    next(error);
  }
};

// Update a course (edit or publish) and logs the appropriate activity
const updateCourse = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    // Check if status is transitioning to published
    const isPublishing = req.body.status === "published" && course.status !== "published";
    const updatedFields = Object.keys(req.body);

    const updatedCourse = await Course.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    await invalidateCatalogCache();

    // Record audit log
    if (isPublishing) {
      await ActivityLog.create({
        action: "COURSE_PUBLISHED",
        courseId: course._id,
        courseTitle: updatedCourse.title,
        performedBy: course.instructorId,
      });
      appEvents.emit("course:published", updatedCourse);
      notifyStudentsOfNewCourse({ course: updatedCourse }).catch(() => {});
    } else {
      await ActivityLog.create({
        action: "COURSE_UPDATED",
        courseId: course._id,
        courseTitle: updatedCourse.title,
        performedBy: course.instructorId,
        details: `Updated fields: ${updatedFields.join(", ")}`,
      });
    }
    res.json(updatedCourse);
  } catch (error) {
    next(error);
  }
};

// Delete a course and records deletion log with preserved courseTitle snapshot
const deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    // Log before deleting so we capture course details
    await ActivityLog.create({
      action: "COURSE_DELETED",
      courseId: course._id,
      courseTitle: course.title,
      performedBy: course.instructorId,
    });

    const courseVideos = await Video.find({ courseId: req.params.id });
    await Promise.all(courseVideos.map((v) => deleteVideoFile(v)));
    await Video.deleteMany({ courseId: req.params.id });
    await Notification.deleteMany({ courseId: req.params.id });
    await Enrollment.deleteMany({ courseId: req.params.id });
    await Course.findByIdAndDelete(req.params.id);
    await invalidateCatalogCache();
    appEvents.emit("course:deleted", { id: req.params.id, title: course.title });

    res.json({ message: "Course deleted successfully" });
  } catch (error) {
    next(error);
  }
};

// Get enrollments for the currently authenticated student (with published video counts)
const getMyEnrollments = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const [enrollments, videoCounts] = await Promise.all([
      Enrollment.find({ studentId })
        .populate("courseId", "title category status description")
        .sort({ createdAt: -1 }),
      Video.aggregate([
        { $match: { isPublished: true } },
        { $group: { _id: "$courseId", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(videoCounts.map((v) => [String(v._id), v.count]));
    const enriched = enrollments.map((enrollment) => {
      const json = enrollment.toJSON();
      if (json.courseId && json.courseId.id) {
        json.courseId.publishedVideoCount = countMap.get(String(json.courseId.id)) || 0;
      }
      return json;
    });

    res.json(enriched);
  } catch (error) {
    next(error);
  }
};

// Enroll authenticated student in a published course
const enrollInCourse = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const courseId = req.params.id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }
    if (course.status !== "published") {
      return res.status(400).json({ message: "Only published courses can be enrolled in." });
    }

    const existing = await Enrollment.findOne({ studentId, courseId });
    if (existing) {
      if (!existing.hasAccess) {
        return res.status(403).json({
          message: "Your access to this course has been revoked by an administrator.",
        });
      }
      return res.status(409).json({ message: "You are already enrolled in this course." });
    }

    const enrollment = await Enrollment.create({
      studentId,
      courseId,
      hasAccess: true,
    });

    appEvents.emit("course:enrolled", { studentId, courseId, title: course.title });
    return res.status(201).json(enrollment);
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "You are already enrolled in this course." });
    }
    return next(error);
  }
};

// Self-service unenroll for authenticated student
const unenrollFromCourse = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const courseId = req.params.id;

    const deleted = await Enrollment.findOneAndDelete({ studentId, courseId });
    if (!deleted) {
      return res.status(404).json({ message: "Enrollment not found for this course." });
    }

    return res.json({ message: "Successfully unenrolled from course." });
  } catch (error) {
    return next(error);
  }
};

// Get enrolled students & completion rates for an instructor's course
const getCourseStudents = async (req, res, next) => {
  try {
    const courseId = req.params.id;
    const [enrollments, progressList] = await Promise.all([
      Enrollment.find({ courseId })
        .populate("studentId", "name email")
        .sort({ enrolledAt: -1 }),
      Progress.find({ courseId }),
    ]);

    const progressMap = new Map(
      progressList.map((p) => [String(p.studentId), p])
    );

    const students = enrollments
      .filter((e) => e.studentId)
      .map((e) => {
        const sId = String(e.studentId._id || e.studentId.id);
        const prog = progressMap.get(sId);
        return {
          enrollmentId: String(e._id),
          studentId: sId,
          name: e.studentId.name || "Unknown",
          email: e.studentId.email || "",
          hasAccess: Boolean(e.hasAccess),
          enrolledAt: e.enrolledAt,
          completionPercent: prog?.completionPercent || 0,
          isCompleted: Boolean(prog?.completedAt || (prog?.completionPercent || 0) >= 100),
        };
      });

    return res.json({
      courseId,
      totalEnrolled: students.length,
      students,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getMyEnrollments,
  enrollInCourse,
  unenrollFromCourse,
  getCourseStudents,
};
