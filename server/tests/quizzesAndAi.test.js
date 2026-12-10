const { gradeQuestions, submitQuizAttempt } = require("../controllers/quizController");
const { parseGeneratedQuestions, createQuizGenerationService } = require("../services/ai/quizGenerationService");
const { createSummaryService } = require("../services/ai/summaryService");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const Enrollment = require("../models/Enrollment");

// Creates mock Express request, response, and next helpers for quiz controller tests.
function createHttpMocks({ body = {}, params = {}, user = null } = {}) {
  return {
    req: { body, params, user },
    res: {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    },
    next: jest.fn(),
  };
}

describe("Member 4 — MCQ Quiz Grading & AI Content Generation (5 tests)", () => {
  // 16. Verifies gradeQuestions scores correct, wrong, and skipped answers and returns explanations.
  test("16. gradeQuestions computes exact score, percentage, and per-question explanations", () => {
    const questions = [
      { prompt: "Q1", options: ["A", "B", "C", "D"], correctIndex: 1, explanation: "B is right" },
      { prompt: "Q2", options: ["A", "B", "C", "D"], correctIndex: 0, explanation: "A is right" },
      { prompt: "Q3", options: ["A", "B", "C", "D"], correctIndex: 3, explanation: "D is right" },
    ];

    const graded = gradeQuestions(questions, [1, 2]);
    expect(graded.score).toBe(1);
    expect(graded.totalQuestions).toBe(3);
    expect(graded.percentage).toBe(33);
    expect(graded.results[0].isCorrect).toBe(true);
    expect(graded.results[1].isCorrect).toBe(false);
    expect(graded.results[1].explanation).toBe("A is right");
    expect(graded.results[2].selectedIndex).toBe(-1);
  });

  // 17. Verifies submitQuizAttempt blocks unenrolled students with 403 and saves graded attempts for enrolled students.
  test("17. submitQuizAttempt rejects unenrolled students with 403 and records attempts for active students", async () => {
    jest.spyOn(Quiz, "findById").mockResolvedValue({
      _id: "quiz-1",
      courseId: "course-1",
      isPublished: true,
      questions: [
        { prompt: "2+2?", options: ["3", "4", "5", "6"], correctIndex: 1, explanation: "2+2 equals 4" },
      ],
    });
    jest.spyOn(Enrollment, "findOne").mockResolvedValue(null);

    const blocked = createHttpMocks({
      user: { sub: "stu-1", role: "student" },
      params: { quizId: "quiz-1" },
      body: { answers: [1] },
    });
    await submitQuizAttempt(blocked.req, blocked.res, blocked.next);
    expect(blocked.res.statusCode).toBe(403);

    Enrollment.findOne.mockResolvedValue({ _id: "enr-1", hasAccess: true });
    jest.spyOn(QuizAttempt, "create").mockResolvedValue({
      id: "attempt-1",
      attemptedAt: new Date("2026-12-10T10:00:00Z"),
    });

    const allowed = createHttpMocks({
      user: { sub: "stu-1", role: "student" },
      params: { quizId: "quiz-1" },
      body: { answers: [1] },
    });
    await submitQuizAttempt(allowed.req, allowed.res, allowed.next);
    expect(allowed.res.statusCode).toBe(201);
    expect(allowed.res.body.score).toBe(1);
    expect(allowed.res.body.percentage).toBe(100);
  });

  // 18. Verifies parseGeneratedQuestions accepts valid MCQ JSON and rejects malformed or mismatched payloads.
  test("18. parseGeneratedQuestions validates strict 4-option MCQ JSON and rejects invalid payloads", () => {
    const validJson = JSON.stringify({
      questions: [
        {
          prompt: "What is O(1)?",
          options: ["Constant", "Linear", "Quadratic", "Logarithmic"],
          correctIndex: 0,
          explanation: "O(1) is constant time.",
        },
        {
          prompt: "Which structure uses FIFO?",
          options: ["Stack", "Queue", "Heap", "Graph"],
          correctIndex: 1,
          explanation: "Queues are FIFO.",
        },
      ],
    });

    const parsed = parseGeneratedQuestions(validJson, 2);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].correctIndex).toBe(0);

    expect(() => parseGeneratedQuestions("not-json", 2)).toThrow(/invalid quiz data/i);
    expect(() => parseGeneratedQuestions(validJson, 3)).toThrow(/requested number of questions/i);
  });

  // 19. Verifies createQuizGenerationService rejects empty lesson notes and formats returned MCQs cleanly.
  test("19. createQuizGenerationService requires lesson source text and builds structured quizzes", async () => {
    const fakeAi = jest.fn().mockResolvedValue(
      JSON.stringify({
        questions: [
          {
            prompt: "Q1?",
            options: ["One", "Two", "Three", "Four"],
            correctIndex: 2,
            explanation: "Three is supported.",
          },
          {
            prompt: "Q2?",
            options: ["Alpha", "Beta", "Gamma", "Delta"],
            correctIndex: 1,
            explanation: "Beta is supported.",
          },
        ],
      })
    );
    const service = createQuizGenerationService({ generateText: fakeAi });

    await expect(
      service.generateQuiz({ title: "Empty", content: "   " }, 2)
    ).rejects.toMatchObject({ code: "AI_SOURCE_REQUIRED" });

    const quiz = await service.generateQuiz(
      { title: "Stacks", moduleTitle: "Week 2", content: "A stack follows LIFO ordering." },
      2
    );
    expect(quiz.title).toBe("Stacks Quiz");
    expect(quiz.moduleTitle).toBe("Week 2");
    expect(quiz.questions).toHaveLength(2);
    expect(fakeAi).toHaveBeenCalledTimes(1);
  });

  // 20. Verifies createSummaryService rejects empty lesson text and generates summary from lesson content.
  test("20. createSummaryService rejects missing notes and invokes generator with formatted prompt", async () => {
    const fakeGenerateText = jest.fn().mockResolvedValue("Overview: Stacks use LIFO.");
    const summaryService = createSummaryService({ generateText: fakeGenerateText });

    expect(() =>
      summaryService.summarizeLesson({ title: "Blank Lesson", content: "" })
    ).toThrow(/does not have text or notes/i);

    const summary = await summaryService.summarizeLesson({
      title: "Queues",
      moduleTitle: "Week 3",
      courseTitle: "DSA",
      content: "A queue removes elements from the front.",
    });
    expect(summary).toBe("Overview: Stacks use LIFO.");
    expect(fakeGenerateText).toHaveBeenCalledWith(expect.stringContaining("A queue removes elements from the front."));
  });
});
