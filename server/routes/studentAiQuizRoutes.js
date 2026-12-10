const express = require("express");
const { authenticate, authorize } = require("../middleware/authMiddleware");
const { generateStudentPracticeQuiz } = require("../controllers/studentAiQuizController");

const router = express.Router();

router.post("/lessons/:lessonId/generate", authenticate, authorize("student", "admin"), generateStudentPracticeQuiz);

module.exports = router;