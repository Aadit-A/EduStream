const Course = require("../models/Course");
const Lesson = require("../models/Lesson");
const Enrollment = require("../models/Enrollment");
const { assertCourseOwnership } = require("../middleware/authMiddleware");
const { createGeminiClient } = require("../services/ai/geminiClient");
const { createSummaryService } = require("../services/ai/summaryService");
const {
  MIN_QUESTION_COUNT,
  MAX_QUESTION_COUNT,
  createQuizGenerationService,
} = require("../services/ai/quizGenerationService");

const geminiClient = createGeminiClient();
const summaryService = createSummaryService(geminiClient);
const quizGenerationService = createQuizGenerationService(geminiClient);

// Generates and returns an AI summary for a course lesson.
async function generateLessonSummary(req, res, next) {
  try {
    const lesson = await Lesson.findById(req.params.lessonId).populate(
      "videoId",
      "title description"
    );
    if (!lesson) return res.status(404).json({ message: "Lesson not found." });

    const course = await Course.findById(lesson.courseId);
    if (!course) return res.status(404).json({ message: "Course not found." });

    const user = req.user;
    const isOwnerOrAdmin = user.role === "admin" || assertCourseOwnership(user, course);
    if (!isOwnerOrAdmin) {
      if (course.status !== "published" || !lesson.isPublished) {
        return res.status(404).json({ message: "Published lesson not found." });
      }
      const enrollment = await Enrollment.findOne({
        studentId: user.sub || user.id,
        courseId: course._id,
        hasAccess: true,
      });
      if (!enrollment) {
        return res.status(403).json({ message: "Active course enrollment is required." });
      }
    }

    const summary = await summaryService.summarizeLesson({
      title: lesson.title,
      moduleTitle: lesson.moduleTitle,
      courseTitle: course.title,
      content: lesson.content,
      videoDescription: lesson.videoId?.description,
    });
    return res.json({ lessonId: String(lesson._id), summary });
  } catch (error) {
    if (error.code === "AI_NOT_CONFIGURED") {
      return res.status(503).json({ message: "AI summaries are not configured on this server." });
    }
    if (error.code === "AI_SOURCE_REQUIRED" || error.code === "AI_SOURCE_TOO_LARGE") {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }
}

// Generates draft MCQ quiz questions from lesson content using AI.
async function generateLessonQuiz(req, res, next) {
  try {
    const questionCount = Number(req.body?.questionCount ?? 5);
    if (!Number.isInteger(questionCount) || questionCount < MIN_QUESTION_COUNT || questionCount > MAX_QUESTION_COUNT) {
      return res.status(400).json({
        message: `Question count must be between ${MIN_QUESTION_COUNT} and ${MAX_QUESTION_COUNT}.`,
      });
    }

    const lesson = await Lesson.findById(req.params.lessonId).populate("videoId", "description");
    if (!lesson) return res.status(404).json({ message: "Lesson not found." });
    const course = await Course.findById(lesson.courseId);
    if (!course) return res.status(404).json({ message: "Course not found." });
    if (!assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "Only the course instructor can generate quiz questions." });
    }

    const quiz = await quizGenerationService.generateQuiz({
      title: lesson.title,
      moduleTitle: lesson.moduleTitle,
      courseTitle: course.title,
      content: lesson.content,
      videoDescription: lesson.videoId?.description,
    }, questionCount);
    return res.json(quiz);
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

module.exports = { generateLessonSummary, generateLessonQuiz };
