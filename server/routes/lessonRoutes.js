const express = require("express");
const multer = require("multer");
const router = express.Router();
const { MAX_VIDEO_SIZE_MB } = require("../config/env");
const {
  authenticate,
  optionalAuthenticate,
  authorize,
} = require("../middleware/authMiddleware");
const {
  getCourseLessons,
  createCourseLesson,
  updateCourseLesson,
  deleteCourseLesson,
} = require("../controllers/lessonController");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_SIZE_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("video/")) {
      return cb(null, true);
    }
    return cb(new Error("Only valid video files (MP4, WebM, OGG, MOV) are allowed."));
  },
});

// Conditionally parses multipart video uploads when attaching a lesson video.
const optionalVideoUpload = (req, res, next) => {
  if (req.is("multipart/form-data")) {
    upload.single("video")(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message || "Video upload failed." });
      }
      return next();
    });
  } else {
    return next();
  }
};

router.get("/course/:courseId", optionalAuthenticate, getCourseLessons);
router.post(
  "/course/:courseId",
  authenticate,
  authorize("instructor"),
  optionalVideoUpload,
  createCourseLesson
);
router.patch("/:lessonId", authenticate, authorize("instructor"), updateCourseLesson);
router.delete("/:lessonId", authenticate, authorize("instructor"), deleteCourseLesson);

module.exports = router;
