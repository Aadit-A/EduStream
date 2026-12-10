const express = require("express");
const router = express.Router();
const {
  authenticate,
  optionalAuthenticate,
  authorize,
} = require("../middleware/authMiddleware");
const {
  getCourseQuizzes,
  getQuizById,
  createCourseQuiz,
  updateCourseQuiz,
  deleteCourseQuiz,
  submitQuizAttempt,
} = require("../controllers/quizController");

router.get("/course/:courseId", optionalAuthenticate, getCourseQuizzes);
router.get("/:quizId", authenticate, getQuizById);
router.post("/course/:courseId", authenticate, authorize("instructor"), createCourseQuiz);
router.patch("/:quizId", authenticate, authorize("instructor"), updateCourseQuiz);
router.delete("/:quizId", authenticate, authorize("instructor"), deleteCourseQuiz);
router.post("/:quizId/attempt", authenticate, authorize("student", "admin"), submitQuizAttempt);

module.exports = router;
