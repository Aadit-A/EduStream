const express = require("express");
const { authenticate, authorize } = require("../middleware/authMiddleware");
const { generateLessonSummary, generateLessonQuiz } = require("../controllers/aiController");

const router = express.Router();

router.post("/lessons/:lessonId/summary", authenticate, generateLessonSummary);
router.post("/lessons/:lessonId/quiz", authenticate, authorize("instructor"), generateLessonQuiz);

module.exports = router;
