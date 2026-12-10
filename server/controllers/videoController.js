const Video = require("../models/Video");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const Notification = require("../models/Notification");
const { invalidateCatalogCache } = require("../services/catalogCache");
const { verifyToken } = require("../utils/jwt");
const { assertCourseOwnership } = require("../middleware/authMiddleware");
const {
  saveVideoFile,
  deleteVideoFile,
  streamVideoWithRange,
} = require("../services/videoStorage");
const { notifyEnrolledStudentsOfVideo } = require("../services/notificationService");
const appEvents = require("../events/appEvents");

// Decodes an optional JWT user from the Authorization header or query string.
function extractOptionalUser(req) {
  const authHeader = req.get("authorization") || req.headers.authorization || "";
  const [scheme, bearerToken] = authHeader.split(" ");
  const token = (scheme === "Bearer" && bearerToken) || req.query?.token;
  if (!token || typeof token !== "string") return null;
  try {
    return verifyToken(token);
  } catch {
    return null;
  }
}

/**
 * Upload a video to an instructor's course
 * POST /videos/course/:courseId
 */
const uploadCourseVideo = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const { title, description, isPublished } = req.body;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    if (!assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to upload to this course." });
    }

    if (!title || typeof title !== "string" || title.trim().length < 2) {
      return res.status(400).json({ message: "Video title must be at least 2 characters long." });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please select a video file to upload." });
    }

    const stored = await saveVideoFile(req.file);
    const publishFlag =
      isPublished === undefined ? true : String(isPublished).toLowerCase() !== "false";

    const video = await Video.create({
      courseId: course._id,
      instructorId: req.user.sub || req.user.id,
      title: title.trim(),
      description: typeof description === "string" ? description.trim() : "",
      storageType: stored.storageType,
      gridfsFileId: stored.gridfsFileId,
      localFileName: stored.localFileName,
      mimeType: stored.mimeType,
      fileSize: stored.fileSize,
      isPublished: publishFlag,
    });
    await invalidateCatalogCache();

    appEvents.emit("video:uploaded", {
      videoId: video.id,
      courseId: course.id,
      title: video.title,
      isPublished: video.isPublished,
    });

    let notifiedCount = 0;
    if (video.isPublished && course.status === "published") {
      const result = await notifyEnrolledStudentsOfVideo({ course, video });
      notifiedCount = result.notifiedCount;
    }

    return res.status(201).json({
      video,
      notifiedCount,
      message: "Video uploaded successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * List videos for a course (all for owning instructor/admin, published-only for others)
 * GET /videos/course/:courseId
 */
const getCourseVideos = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const user = extractOptionalUser(req);
    const isOwnerOrAdmin =
      user && (user.role === "admin" || assertCourseOwnership(user, course));

    if (!isOwnerOrAdmin && course.status !== "published") {
      return res.status(403).json({ message: "This course is not published." });
    }

    const filter = isOwnerOrAdmin
      ? { courseId }
      : { courseId, isPublished: true };

    const videos = await Video.find(filter).sort({ createdAt: -1 });
    return res.json(videos);
  } catch (error) {
    return next(error);
  }
};

/**
 * Get all published videos across the logged-in student's active enrolled courses
 * GET /videos/my-feed
 */
const getMyVideoFeed = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const activeEnrollments = await Enrollment.find({
      studentId,
      hasAccess: true,
    }).populate("courseId", "title category status");

    const publishedCourseIds = activeEnrollments
      .filter((e) => e.courseId && e.courseId.status === "published")
      .map((e) => e.courseId._id);

    if (publishedCourseIds.length === 0) {
      return res.json([]);
    }

    const videos = await Video.find({
      courseId: { $in: publishedCourseIds },
      isPublished: true,
    })
      .populate("courseId", "title category status")
      .sort({ createdAt: -1 });

    return res.json(videos);
  } catch (error) {
    return next(error);
  }
};

/**
 * Stream a video with HTTP Range support after strict backend authorization
 * GET /videos/:videoId/stream
 */
const streamCourseVideo = async (req, res, next) => {
  try {
    const user = extractOptionalUser(req);
    if (!user) {
      return res.status(401).json({ message: "Authentication required to watch this video." });
    }

    const video = await Video.findById(req.params.videoId);
    if (!video) {
      return res.status(404).json({ message: "Video not found." });
    }

    const course = await Course.findById(video.courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const isAdmin = user.role === "admin";
    const isOwner = assertCourseOwnership(user, course);

    if (!isAdmin && !isOwner) {
      if (user.role !== "student" || course.status !== "published" || !video.isPublished) {
        return res.status(403).json({ message: "You do not have permission to watch this video." });
      }

      const enrollment = await Enrollment.findOne({
        studentId: user.sub || user.id,
        courseId: course._id,
        hasAccess: true,
      });

      if (!enrollment) {
        return res.status(403).json({
          message: "Active course enrollment is required to watch this video.",
        });
      }
    }

    return streamVideoWithRange(req, res, video);
  } catch (error) {
    return next(error);
  }
};

/**
 * Toggle publish status or update video metadata (owning instructor only)
 * PATCH /videos/:videoId
 */
const updateCourseVideo = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.videoId);
    if (!video) {
      return res.status(404).json({ message: "Video not found." });
    }

    const course = await Course.findById(video.courseId);
    if (!course || !assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to modify this video." });
    }

    const wasPublished = video.isPublished;
    if (typeof req.body.title === "string" && req.body.title.trim().length >= 2) {
      video.title = req.body.title.trim();
    }
    if (typeof req.body.description === "string") {
      video.description = req.body.description.trim();
    }
    if (typeof req.body.isPublished === "boolean") {
      video.isPublished = req.body.isPublished;
    }

    await video.save();
    await invalidateCatalogCache();

    if (!wasPublished && video.isPublished && course.status === "published") {
      await notifyEnrolledStudentsOfVideo({ course, video });
    }

    return res.json(video);
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a video and its stored binary (owning instructor only)
 * DELETE /videos/:videoId
 */
const deleteCourseVideo = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.videoId);
    if (!video) {
      return res.status(404).json({ message: "Video not found." });
    }

    const course = await Course.findById(video.courseId);
    if (!course || !assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to delete this video." });
    }

    await deleteVideoFile(video);
    await Notification.deleteMany({ videoId: video._id });
    await Video.findByIdAndDelete(video._id);
    await invalidateCatalogCache();

    return res.json({ message: "Video deleted successfully.", id: req.params.videoId });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  uploadCourseVideo,
  getCourseVideos,
  getMyVideoFeed,
  streamCourseVideo,
  updateCourseVideo,
  deleteCourseVideo,
};
