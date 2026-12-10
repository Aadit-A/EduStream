const express = require("express");
const multer = require("multer");
const router = express.Router();
const { MAX_VIDEO_SIZE_MB } = require("../config/env");
const { authenticate, authorize } = require("../middleware/authMiddleware");
const {
  uploadCourseVideo,
  getCourseVideos,
  getMyVideoFeed,
  streamCourseVideo,
  updateCourseVideo,
  deleteCourseVideo,
} = require("../controllers/videoController");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_SIZE_MB * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("video/")) {
      return cb(null, true);
    }
    return cb(new Error("Only valid video files (MP4, WebM, OGG, MOV) are allowed."));
  },
});

// Handles single video file multipart uploads and surfaces upload errors.
const handleMulterUpload = (req, res, next) => {
  upload.single("video")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "Video upload failed." });
    }
    return next();
  });
};

// GET /videos/my-feed — published videos across student's enrolled courses
router.get("/my-feed", authenticate, authorize("student"), getMyVideoFeed);

// GET /videos/course/:courseId — list course videos
router.get("/course/:courseId", getCourseVideos);

// POST /videos/course/:courseId — upload video (owning instructor only)
router.post(
  "/course/:courseId",
  authenticate,
  authorize("instructor"),
  handleMulterUpload,
  uploadCourseVideo
);

// GET /videos/:videoId/stream — protected HTTP Range stream
router.get("/:videoId/stream", streamCourseVideo);

// PATCH /videos/:videoId — update or toggle publish (owning instructor only)
router.patch("/:videoId", authenticate, authorize("instructor"), updateCourseVideo);

// DELETE /videos/:videoId — delete video (owning instructor only)
router.delete("/:videoId", authenticate, authorize("instructor"), deleteCourseVideo);

module.exports = router;
