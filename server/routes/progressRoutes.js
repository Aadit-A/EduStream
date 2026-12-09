const express = require("express");
const router = express.Router();
const {
  getCourseProgress,
  toggleLessonComplete,
  toggleVideoComplete,
  updateVideoTimestamp,
} = require("../controllers/progressController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

router.get("/course/:courseId", authenticate, authorize("student"), getCourseProgress);
router.post(
  "/course/:courseId/lessons/:lessonId/complete",
  authenticate,
  authorize("student"),
  toggleLessonComplete
);
router.post(
  "/course/:courseId/videos/:videoId/complete",
  authenticate,
  authorize("student"),
  toggleVideoComplete
);
router.patch(
  "/course/:courseId/videos/:videoId/timestamp",
  authenticate,
  authorize("student"),
  updateVideoTimestamp
);

module.exports = router;
