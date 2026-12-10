const Lesson = require("../models/Lesson");
const Course = require("../models/Course");
const Video = require("../models/Video");
const { assertCourseOwnership } = require("../middleware/authMiddleware");
const { saveVideoFile } = require("../services/videoStorage");
const { invalidateCatalogCache } = require("../services/catalogCache");
const {
  notifyEnrolledStudentsOfVideo,
  notifyEnrolledStudentsOfUpdate,
} = require("../services/notificationService");

// GET /lessons/course/:courseId — list structured lessons (all for owning instructor/admin, published-only for others)
const getCourseLessons = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const isOwnerOrAdmin =
      req.user?.role === "admin" || assertCourseOwnership(req.user, course);

    const query = { courseId };
    if (!isOwnerOrAdmin) {
      query.isPublished = true;
    }

    const lessons = await Lesson.find(query)
      .populate("videoId", "title description mimeType fileSize isPublished")
      .sort({ order: 1, createdAt: 1 });

    return res.json(lessons);
  } catch (error) {
    return next(error);
  }
};

// POST /lessons/course/:courseId — create a text or video lesson (owning instructor only)
const createCourseLesson = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }
    if (!assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to add content to this course." });
    }

    const { moduleTitle, title, type, content, videoId, order, isPublished } = req.body;
    if (!title || typeof title !== "string" || title.trim().length < 2) {
      return res.status(400).json({ message: "Lesson title must be at least 2 characters." });
    }
    if (!["text", "video"].includes(type)) {
      return res.status(400).json({ message: "Lesson type must be 'text' or 'video'." });
    }

    const publishFlag =
      isPublished === undefined ? true : String(isPublished).toLowerCase() !== "false";

    let resolvedVideoId = null;
    if (type === "text") {
      if (!content || !String(content).trim()) {
        return res.status(400).json({ message: "Reading content is required for a text lesson." });
      }
    } else if (type === "video") {
      if (req.file) {
        const stored = await saveVideoFile(req.file);
        const video = await Video.create({
          courseId: course._id,
          instructorId: req.user.sub || req.user.id,
          title: title.trim(),
          description: typeof content === "string" ? content.trim() : "",
          storageType: stored.storageType,
          gridfsFileId: stored.gridfsFileId,
          localFileName: stored.localFileName,
          mimeType: stored.mimeType,
          fileSize: stored.fileSize,
          isPublished: publishFlag,
        });
        await invalidateCatalogCache();
        resolvedVideoId = video._id;
        if (video.isPublished && course.status === "published") {
          await notifyEnrolledStudentsOfVideo({ course, video });
        }
      } else if (videoId) {
        const existingVideo = await Video.findOne({ _id: videoId, courseId });
        if (!existingVideo) {
          return res.status(404).json({ message: "Selected video not found in this course." });
        }
        resolvedVideoId = existingVideo._id;
      } else {
        return res.status(400).json({ message: "Please upload a video file or select an existing video." });
      }
    }

    const existingCount = await Lesson.countDocuments({ courseId });
    const lesson = await Lesson.create({
      courseId: course._id,
      instructorId: req.user.sub || req.user.id,
      moduleTitle: moduleTitle && String(moduleTitle).trim() ? String(moduleTitle).trim() : "Module 1",
      title: title.trim(),
      type,
      content: typeof content === "string" ? content.trim() : "",
      videoId: resolvedVideoId,
      order: order !== undefined && order !== "" ? Number(order) : existingCount + 1,
      isPublished: publishFlag,
    });

    const populated = await Lesson.findById(lesson._id).populate(
      "videoId",
      "title description mimeType fileSize isPublished"
    );

    if (publishFlag && course.status === "published" && type === "text") {
      notifyEnrolledStudentsOfUpdate({
        course,
        title: `New Reading in ${course.title}`,
        message: `"${lesson.title}" has been added to ${lesson.moduleTitle}.`,
      }).catch(() => {});
    }

    return res.status(201).json(populated);
  } catch (error) {
    return next(error);
  }
};

// PATCH /lessons/:lessonId — update a lesson (owning instructor only)
const updateCourseLesson = async (req, res, next) => {
  try {
    const lesson = await Lesson.findById(req.params.lessonId);
    if (!lesson) {
      return res.status(404).json({ message: "Lesson not found." });
    }

    const course = await Course.findById(lesson.courseId);
    if (!course || !assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to edit this lesson." });
    }

    const allowed = ["moduleTitle", "title", "content", "order", "isPublished"];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        lesson[field] = req.body[field];
      }
    });

    await lesson.save();
    const populated = await Lesson.findById(lesson._id).populate(
      "videoId",
      "title description mimeType fileSize isPublished"
    );
    return res.json(populated);
  } catch (error) {
    return next(error);
  }
};

// DELETE /lessons/:lessonId — delete a lesson (owning instructor only)
const deleteCourseLesson = async (req, res, next) => {
  try {
    const lesson = await Lesson.findById(req.params.lessonId);
    if (!lesson) {
      return res.status(404).json({ message: "Lesson not found." });
    }

    const course = await Course.findById(lesson.courseId);
    if (!course || !assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to delete this lesson." });
    }

    await Lesson.findByIdAndDelete(lesson._id);
    return res.json({ message: "Lesson deleted successfully." });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getCourseLessons,
  createCourseLesson,
  updateCourseLesson,
  deleteCourseLesson,
};
