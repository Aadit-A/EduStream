const { validateUser, validateCourse } = require("../middleware/validate");
const { getCourseVideos, streamCourseVideo } = require("../controllers/videoController");
const { createCourseLesson } = require("../controllers/lessonController");
const { generateToken } = require("../utils/jwt");
const Course = require("../models/Course");
const Video = require("../models/Video");
const Lesson = require("../models/Lesson");

// Creates mock Express request, response, and next helpers for route/controller tests.
function createHttpMocks({ body = {}, params = {}, headers = {}, query = {}, user = null } = {}) {
  const req = {
    body,
    params,
    headers,
    query,
    user,
    get(name) {
      return headers[name.toLowerCase()] || headers[name] || "";
    },
  };
  const res = {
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
  };
  const next = jest.fn();
  return { req, res, next };
}

describe("Member 2 — Validation, Course Videos & Lesson Content (5 tests)", () => {
  // 6. Verifies validateUser rejects invalid fields with 400 and passes valid payloads.
  test("6. validateUser rejects invalid input with 400 and calls next for valid registration", () => {
    const bad = createHttpMocks({
      body: { name: "A", email: "not-an-email", password: "123", role: "superadmin" },
    });
    validateUser(bad.req, bad.res, bad.next);
    expect(bad.res.statusCode).toBe(400);
    expect(bad.res.body.message).toMatch(/email/i);
    expect(bad.next).not.toHaveBeenCalled();

    const good = createHttpMocks({
      body: { name: "Grace Hopper", email: "grace@learnflow.test", password: "password1", role: "student" },
    });
    validateUser(good.req, good.res, good.next);
    expect(good.next).toHaveBeenCalledTimes(1);
  });

  // 7. Verifies validateCourse injects authenticated instructorId and validates title/category/status.
  test("7. validateCourse enforces title/category/status rules and injects instructorId", () => {
    const bad = createHttpMocks({
      user: { sub: "inst-10", role: "instructor" },
      body: { title: "AI", category: "", status: "archived" },
    });
    validateCourse(bad.req, bad.res, bad.next);
    expect(bad.res.statusCode).toBe(400);
    expect(bad.next).not.toHaveBeenCalled();

    const good = createHttpMocks({
      user: { sub: "inst-10", role: "instructor" },
      body: { title: "Distributed Systems", category: "Computer Science", status: "published" },
    });
    validateCourse(good.req, good.res, good.next);
    expect(good.req.body.instructorId).toBe("inst-10");
    expect(good.next).toHaveBeenCalledTimes(1);
  });

  // 8. Verifies getCourseVideos hides draft courses and unpublished videos from non-owners.
  test("8. getCourseVideos blocks draft courses for guests and filters published videos", async () => {
    jest.spyOn(Course, "findById").mockResolvedValue({
      _id: "course-1",
      instructorId: "inst-1",
      status: "draft",
    });

    const guestMock = createHttpMocks({ params: { courseId: "course-1" } });
    await getCourseVideos(guestMock.req, guestMock.res, guestMock.next);
    expect(guestMock.res.statusCode).toBe(403);

    Course.findById.mockResolvedValue({
      _id: "course-1",
      instructorId: "inst-1",
      status: "published",
    });
    const sortSpy = jest.fn().mockResolvedValue([{ id: "vid-1", isPublished: true }]);
    const findSpy = jest.spyOn(Video, "find").mockReturnValue({ sort: sortSpy });

    const studentToken = generateToken({ id: "stu-1", email: "s@test.com", role: "student" });
    const studentMock = createHttpMocks({
      params: { courseId: "course-1" },
      headers: { authorization: `Bearer ${studentToken}` },
    });
    await getCourseVideos(studentMock.req, studentMock.res, studentMock.next);
    expect(findSpy).toHaveBeenCalledWith({ courseId: "course-1", isPublished: true });
    expect(studentMock.res.body).toEqual([{ id: "vid-1", isPublished: true }]);
  });

  // 9. Verifies streamCourseVideo rejects unauthenticated callers and unpublished videos for students.
  test("9. streamCourseVideo returns 401 without auth and 403 when video/course is restricted", async () => {
    const unauth = createHttpMocks({ params: { videoId: "vid-1" } });
    await streamCourseVideo(unauth.req, unauth.res, unauth.next);
    expect(unauth.res.statusCode).toBe(401);

    const token = generateToken({ id: "stu-1", email: "s@test.com", role: "student" });
    jest.spyOn(Video, "findById").mockResolvedValue({
      _id: "vid-1",
      courseId: "course-1",
      isPublished: false,
    });
    jest.spyOn(Course, "findById").mockResolvedValue({
      _id: "course-1",
      instructorId: "inst-9",
      status: "published",
    });

    const restricted = createHttpMocks({
      params: { videoId: "vid-1" },
      headers: { authorization: `Bearer ${token}` },
    });
    await streamCourseVideo(restricted.req, restricted.res, restricted.next);
    expect(restricted.res.statusCode).toBe(403);
  });

  // 10. Verifies createCourseLesson enforces ownership, text content requirement, and creates lessons.
  test("10. createCourseLesson enforces instructor ownership, validates text content, and saves lessons", async () => {
    jest.spyOn(Course, "findById").mockResolvedValue({
      _id: "course-1",
      id: "course-1",
      instructorId: "inst-1",
      status: "draft",
    });

    const wrongOwner = createHttpMocks({
      user: { sub: "inst-2", role: "instructor" },
      params: { courseId: "course-1" },
      body: { title: "Week 1 Reading", type: "text", content: "Intro" },
    });
    await createCourseLesson(wrongOwner.req, wrongOwner.res, wrongOwner.next);
    expect(wrongOwner.res.statusCode).toBe(403);

    const missingText = createHttpMocks({
      user: { sub: "inst-1", role: "instructor" },
      params: { courseId: "course-1" },
      body: { title: "Week 1 Reading", type: "text", content: "   " },
    });
    await createCourseLesson(missingText.req, missingText.res, missingText.next);
    expect(missingText.res.statusCode).toBe(400);

    jest.spyOn(Lesson, "countDocuments").mockResolvedValue(2);
    jest.spyOn(Lesson, "create").mockResolvedValue({ _id: "lesson-3", title: "Week 1 Reading" });
    const populateSpy = jest.fn().mockResolvedValue({
      id: "lesson-3",
      title: "Week 1 Reading",
      type: "text",
      order: 3,
    });
    jest.spyOn(Lesson, "findById").mockReturnValue({ populate: populateSpy });

    const valid = createHttpMocks({
      user: { sub: "inst-1", role: "instructor" },
      params: { courseId: "course-1" },
      body: { moduleTitle: "Week 1", title: "Week 1 Reading", type: "text", content: "Course notes" },
    });
    await createCourseLesson(valid.req, valid.res, valid.next);
    expect(valid.res.statusCode).toBe(201);
    expect(valid.res.body.order).toBe(3);
  });
});
