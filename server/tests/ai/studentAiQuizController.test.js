const mockGenerateQuiz = jest.fn();
jest.mock("../../models/Lesson", () => ({ findById: jest.fn() }));
jest.mock("../../models/Course", () => ({ findById: jest.fn() }));
jest.mock("../../models/Enrollment", () => ({ findOne: jest.fn() }));
jest.mock("../../services/ai/geminiClient", () => ({
  createGeminiClient: jest.fn(() => ({ generateText: jest.fn() })),
}));
jest.mock("../../services/ai/quizGenerationService", () => ({
  MIN_QUESTION_COUNT: 2,
  MAX_QUESTION_COUNT: 10,
  createQuizGenerationService: jest.fn(() => ({
    generateQuiz: (...args) => mockGenerateQuiz(...args),
  })),
}));

const Lesson = require("../../models/Lesson");
const Course = require("../../models/Course");
const Enrollment = require("../../models/Enrollment");
const { generateStudentPracticeQuiz } = require("../../controllers/studentAiQuizController");

function response() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
}

function preparePublishedLesson() {
  const lesson = {
    _id: "lesson-1",
    courseId: "course-1",
    title: "Cell Biology",
    moduleTitle: "Module 1",
    content: "Cells contain a nucleus.",
    isPublished: true,
    videoId: { description: "An introduction to cells." },
  };
  Lesson.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(lesson) });
  Course.findById.mockResolvedValue({ _id: "course-1", title: "Biology", status: "published" });
}

describe("student AI practice quiz endpoint", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("requires an active enrollment and does not call Gemini otherwise", async () => {
    preparePublishedLesson();
    Enrollment.findOne.mockResolvedValue(null);
    const res = response();
    const next = jest.fn();

    await generateStudentPracticeQuiz({
      params: { lessonId: "lesson-1" },
      body: { questionCount: 5 },
      user: { role: "student", sub: "student-1" },
    }, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockGenerateQuiz).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  test("generates an ephemeral quiz for an enrolled student", async () => {
    preparePublishedLesson();
    Enrollment.findOne.mockResolvedValue({ hasAccess: true });
    const quiz = {
      title: "Cell Biology Quiz",
      moduleTitle: "Module 1",
      questions: [{ prompt: "Where is DNA stored?", options: ["Nucleus", "Cell wall", "Ribosome", "Cytoplasm"], correctIndex: 0, explanation: "The nucleus contains DNA." }],
    };
    mockGenerateQuiz.mockResolvedValue(quiz);
    const res = response();

    await generateStudentPracticeQuiz({
      params: { lessonId: "lesson-1" },
      body: { questionCount: 2 },
      user: { role: "student", sub: "student-1" },
    }, res, jest.fn());

    expect(Enrollment.findOne).toHaveBeenCalledWith({
      studentId: "student-1",
      courseId: "course-1",
      hasAccess: true,
    });
    expect(mockGenerateQuiz).toHaveBeenCalledWith(expect.objectContaining({
      title: "Cell Biology",
      content: "Cells contain a nucleus.",
    }), 2);
    expect(res.json).toHaveBeenCalledWith({
      ...quiz,
      lessonId: "lesson-1",
      courseId: "course-1",
    });
  });

  test("returns a clear configuration response when the key is missing", async () => {
    preparePublishedLesson();
    Enrollment.findOne.mockResolvedValue({ hasAccess: true });
    mockGenerateQuiz.mockRejectedValue(Object.assign(new Error("missing key"), { code: "AI_NOT_CONFIGURED" }));
    const res = response();

    await generateStudentPracticeQuiz({
      params: { lessonId: "lesson-1" },
      body: { questionCount: 5 },
      user: { role: "student", sub: "student-1" },
    }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      message: "AI quiz generation is not configured on this server.",
    });
  });
  test("rejects unpublished lessons before looking up enrollment or calling Gemini", async () => {
    const unpublishedLesson = {
      _id: "lesson-1",
      courseId: "course-1",
      title: "Draft lesson",
      isPublished: false,
      content: "Private draft notes.",
    };
    Lesson.findById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(unpublishedLesson),
    });
    const res = response();

    await generateStudentPracticeQuiz({
      params: { lessonId: "lesson-1" },
      body: { questionCount: 5 },
      user: { role: "student", sub: "student-1" },
    }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(404);
    expect(Enrollment.findOne).not.toHaveBeenCalled();
    expect(mockGenerateQuiz).not.toHaveBeenCalled();
  });
  test("rejects invalid question counts before reading lesson data", async () => {
    const res = response();
    const next = jest.fn();

    await generateStudentPracticeQuiz({
      params: { lessonId: "lesson-1" },
      body: { questionCount: 11 },
      user: { role: "student", sub: "student-1" },
    }, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Lesson.findById).not.toHaveBeenCalled();
    expect(mockGenerateQuiz).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});

