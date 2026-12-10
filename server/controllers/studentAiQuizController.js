const Course = require("../models/Course");
const Lesson = require("../models/Lesson");
const Enrollment = require("../models/Enrollment");
const { createGeminiClient } = require("../services/ai/geminiClient");
const {
  MIN_QUESTION_COUNT,
  MAX_QUESTION_COUNT,
  createQuizGenerationService,
} = require("../services/ai/quizGenerationService");

const quizGenerationService = createQuizGenerationService(createGeminiClient());

// Generates a practice MCQ quiz for an enrolled student.
async function generateStudentPracticeQuiz(req, res, next) {
  try {
    const questionCount = Number(req.body?.questionCount ?? 5);
    if (!Number.isInteger(questionCount) || questionCount < MIN_QUESTION_COUNT || questionCount > MAX_QUESTION_COUNT) {
      return res.status(400).json({
        message: "Question count must be between " + MIN_QUESTION_COUNT + " and " + MAX_QUESTION_COUNT + ".",
      });
    }

    const lesson = await Lesson.findById(req.params.lessonId).populate("videoId", "description");
    if (!lesson || !lesson.isPublished) {
      return res.status(404).json({ message: "Published lesson not found." });
    }

    const course = await Course.findById(lesson.courseId);
    if (!course || course.status !== "published") {
      return res.status(404).json({ message: "Published course not found." });
    }

    const studentId = req.user.sub || req.user.id;
    if (req.user.role !== "admin") {
      const enrollment = await Enrollment.findOne({
        studentId,
        courseId: course._id,
        hasAccess: true,
      });
      if (!enrollment) {
        return res.status(403).json({ message: "Active course enrollment is required." });
      }
    }

    const quiz = await quizGenerationService.generateQuiz({
      title: lesson.title,
      moduleTitle: lesson.moduleTitle,
      courseTitle: course.title,
      content: lesson.content,
      videoDescription: lesson.videoId?.description,
    }, questionCount);

    return res.json({
      ...quiz,
      lessonId: String(lesson._id),
      courseId: String(course._id),
    });
  } catch (error) {
    if (error.code === "AI_NOT_CONFIGURED") {
      return res.status(503).json({ message: "AI quiz generation is not configured on this server." });
    }
    if (["AI_SOURCE_REQUIRED", "AI_SOURCE_TOO_LARGE", "AI_INVALID_QUESTION_COUNT"].includes(error.code)) {
      return res.status(400).json({ message: error.message });
    }
    if (error.code === "AI_INVALID_RESPONSE") {
      return res.status(502).json({ message: error.message });
    }
    return next(error);
  }
}

module.exports = { generateStudentPracticeQuiz };