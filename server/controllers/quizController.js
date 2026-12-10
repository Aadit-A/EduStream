const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const { assertCourseOwnership } = require("../middleware/authMiddleware");
const { notifyEnrolledStudentsOfUpdate } = require("../services/notificationService");

// Grades submitted quiz answers and builds per-question explanations.
function gradeQuestions(questions, answers = []) {
  let score = 0;
  const results = questions.map((q, idx) => {
    const selectedIndex = Number.isInteger(answers[idx]) ? answers[idx] : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score += 1;
    return {
      questionIndex: idx,
      prompt: q.prompt,
      options: q.options,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation || "",
    };
  });
  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
  return { score, totalQuestions, percentage, results };
}

// GET /quizzes/course/:courseId — list quizzes for a course
const getCourseQuizzes = async (req, res, next) => {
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

    const quizzes = await Quiz.find(query).sort({ createdAt: 1 });
    const role = req.user?.role;
    const isAdmin = role === "admin";
    const isOwner = assertCourseOwnership(req.user, course);

    if (isOwner && !isAdmin) {
      return res.json(quizzes);
    }

    const attemptUserId =
      role === "student" || isAdmin ? req.user.sub || req.user.id : null;
    const attempts = attemptUserId
      ? await QuizAttempt.find({ studentId: attemptUserId, courseId }).sort({ attemptedAt: -1 })
      : [];

    const latestByQuiz = new Map();
    for (const att of attempts) {
      const qId = String(att.quizId);
      if (!latestByQuiz.has(qId)) {
        latestByQuiz.set(qId, att);
      }
    }

    const formatted = quizzes.map((quiz) => {
      const json = quiz.toJSON();
      const attempt = latestByQuiz.get(String(quiz._id));
      if (!isOwnerOrAdmin) {
        json.questions = (json.questions || []).map((q) => ({
          prompt: q.prompt,
          options: q.options,
        }));
      }
      if (attempt) {
        const graded = gradeQuestions(quiz.questions, attempt.answers);
        json.latestAttempt = {
          score: attempt.score,
          totalQuestions: attempt.totalQuestions,
          percentage: attempt.percentage,
          attemptedAt: attempt.attemptedAt,
          results: graded.results,
        };
      }
      return json;
    });

    return res.json(formatted);
  } catch (error) {
    return next(error);
  }
};

// POST /quizzes/course/:courseId — create MCQ quiz (owning instructor only)
const createCourseQuiz = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }
    if (!assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to add quizzes to this course." });
    }

    const { moduleTitle, title, timeLimitMinutes, questions, isPublished } = req.body || {};
    if (!title || String(title).trim().length < 2) {
      return res.status(400).json({ message: "Quiz title must be at least 2 characters." });
    }
    const parsedTimeLimit = Math.min(180, Math.max(1, Number(timeLimitMinutes) || 10));
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ message: "Quiz must include at least 1 MCQ question." });
    }

    const cleanedQuestions = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const prompt = String(q?.prompt || "").trim();
      const options = Array.isArray(q?.options)
        ? q.options.map((o) => String(o || "").trim()).filter(Boolean)
        : [];
      const correctIndex = Number(q?.correctIndex);
      const explanation = String(q?.explanation || "").trim();

      if (!prompt) {
        return res.status(400).json({ message: `Question ${i + 1} is missing a prompt.` });
      }
      if (options.length < 2) {
        return res.status(400).json({ message: `Question ${i + 1} needs at least 2 options.` });
      }
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
        return res.status(400).json({ message: `Question ${i + 1} has an invalid correct answer.` });
      }

      cleanedQuestions.push({ prompt, options, correctIndex, explanation });
    }

    const publishFlag = isPublished === undefined ? true : Boolean(isPublished);
    const quiz = await Quiz.create({
      courseId: course._id,
      instructorId: req.user.sub || req.user.id,
      moduleTitle: moduleTitle && String(moduleTitle).trim() ? String(moduleTitle).trim() : "Module 1",
      title: String(title).trim(),
      timeLimitMinutes: parsedTimeLimit,
      questions: cleanedQuestions,
      isPublished: publishFlag,
    });

    if (publishFlag && course.status === "published") {
      notifyEnrolledStudentsOfUpdate({
        course,
        title: `New Quiz in ${course.title}`,
        message: `Quiz "${quiz.title}" (${quiz.questions.length} questions) is now available.`,
      }).catch(() => {});
    }

    return res.status(201).json(quiz);
  } catch (error) {
    return next(error);
  }
};

// PATCH /quizzes/:quizId — toggle publish or update quiz (owning instructor only)
const updateCourseQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const course = await Course.findById(quiz.courseId);
    if (!course || !assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to edit this quiz." });
    }

    if (req.body.isPublished !== undefined) quiz.isPublished = Boolean(req.body.isPublished);
    if (req.body.title !== undefined) quiz.title = String(req.body.title).trim();
    if (req.body.moduleTitle !== undefined) quiz.moduleTitle = String(req.body.moduleTitle).trim();
    if (req.body.timeLimitMinutes !== undefined) {
      quiz.timeLimitMinutes = Math.min(180, Math.max(1, Number(req.body.timeLimitMinutes) || 10));
    }

    await quiz.save();
    return res.json(quiz);
  } catch (error) {
    return next(error);
  }
};

// DELETE /quizzes/:quizId — delete quiz (owning instructor only)
const deleteCourseQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const course = await Course.findById(quiz.courseId);
    if (!course || !assertCourseOwnership(req.user, course)) {
      return res.status(403).json({ message: "You do not have permission to delete this quiz." });
    }

    await Promise.all([
      Quiz.findByIdAndDelete(quiz._id),
      QuizAttempt.deleteMany({ quizId: quiz._id }),
    ]);

    return res.json({ message: "Quiz deleted successfully." });
  } catch (error) {
    return next(error);
  }
};

// POST /quizzes/:quizId/attempt — grade student/admin MCQ attempt & return explanations
const submitQuizAttempt = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const isAdmin = req.user.role === "admin";
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz || (!isAdmin && !quiz.isPublished)) {
      return res.status(404).json({ message: "Published quiz not found." });
    }

    if (!isAdmin) {
      const enrollment = await Enrollment.findOne({
        studentId,
        courseId: quiz.courseId,
        hasAccess: true,
      });
      if (!enrollment) {
        return res.status(403).json({ message: "Active course enrollment is required to attempt this quiz." });
      }
    }

    const answers = Array.isArray(req.body?.answers) ? req.body.answers.map(Number) : [];
    const graded = gradeQuestions(quiz.questions, answers);

    const attempt = await QuizAttempt.create({
      studentId,
      courseId: quiz.courseId,
      quizId: quiz._id,
      answers,
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      percentage: graded.percentage,
    });

    return res.status(201).json({
      attemptId: attempt.id,
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      percentage: graded.percentage,
      attemptedAt: attempt.attemptedAt,
      results: graded.results,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /quizzes/:quizId — get a single quiz for starting an attempt
const getQuizById = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const course = await Course.findById(quiz.courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const isOwnerOrAdmin =
      req.user?.role === "admin" || assertCourseOwnership(req.user, course);

    if (!isOwnerOrAdmin) {
      if (!quiz.isPublished || course.status !== "published") {
        return res.status(404).json({ message: "Published quiz not found." });
      }
      const studentId = req.user.sub || req.user.id;
      const enrollment = await Enrollment.findOne({
        studentId,
        courseId: course._id,
        hasAccess: true,
      });
      if (!enrollment) {
        return res.status(403).json({ message: "Active course enrollment is required to take this quiz." });
      }
    }

    const json = quiz.toJSON();
    if (!isOwnerOrAdmin) {
      json.questions = (json.questions || []).map((q) => ({
        prompt: q.prompt,
        options: q.options,
      }));
    }
    json.courseTitle = course.title;
    return res.json(json);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  gradeQuestions,
  getCourseQuizzes,
  getQuizById,
  createCourseQuiz,
  updateCourseQuiz,
  deleteCourseQuiz,
  submitQuizAttempt,
};
