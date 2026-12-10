const { computeCompletion, getUnifiedProgressStats } = require("../controllers/progressController");
const { issueCertificateIfEligible } = require("../controllers/certificateController");
const Course = require("../models/Course");
const User = require("../models/User");
const Enrollment = require("../models/Enrollment");
const Lesson = require("../models/Lesson");
const Video = require("../models/Video");
const Progress = require("../models/Progress");
const Certificate = require("../models/Certificate");

// Helper to stub Mongoose chainable .populate() or .select() calls cleanly.
function chainResult(value) {
  return {
    populate: jest.fn().mockResolvedValue(value),
    select: jest.fn().mockResolvedValue(value),
  };
}

describe("Member 3 — Progress Tracking & Verified Certificates (5 tests)", () => {
  // 11. Verifies computeCompletion ignores deleted IDs and triggers isCompleted only at 100%.
  test("11. computeCompletion filters stale IDs and marks completed only when all published items finish", () => {
    const partial = computeCompletion(["l1", "deleted-item"], ["l1", "l2"]);
    expect(partial.validCompleted).toEqual(["l1"]);
    expect(partial.total).toBe(2);
    expect(partial.percent).toBe(50);
    expect(partial.isCompleted).toBe(false);

    const full = computeCompletion(["l1", "l2"], ["l1", "l2"]);
    expect(full.percent).toBe(100);
    expect(full.isCompleted).toBe(true);
  });

  // 12. Verifies getUnifiedProgressStats combines structured lessons and unlinked videos without double-counting.
  test("12. getUnifiedProgressStats merges lessons and unlinked videos without duplicating linked video lessons", () => {
    const publishedLessons = [
      { _id: "lesson-text" },
      { _id: "lesson-video-wrapper", videoId: "vid-linked" },
    ];
    const publishedVideos = [
      { _id: "vid-linked" },
      { _id: "vid-standalone" },
    ];
    const progress = {
      completedLessonIds: ["lesson-text"],
      completedVideoIds: ["vid-standalone"],
    };

    const stats = getUnifiedProgressStats(progress, publishedLessons, publishedVideos);
    expect(stats.total).toBe(3);
    expect(stats.completedItemIds).toEqual(["lesson-text", "vid-standalone"]);
    expect(stats.percent).toBe(67);
    expect(stats.isCompleted).toBe(false);
  });

  // 13. Verifies issueCertificateIfEligible blocks issuance when the instructor has not marked the course complete.
  test("13. issueCertificateIfEligible blocks certificates until instructor marks isContentComplete true", async () => {
    jest.spyOn(Course, "findById").mockReturnValue(
      chainResult({ _id: "c1", status: "published", isContentComplete: false })
    );
    jest.spyOn(User, "findById").mockResolvedValue({ _id: "s1", name: "Ada" });
    jest.spyOn(Enrollment, "findOne").mockResolvedValue({ _id: "enr1", hasAccess: true });
    jest.spyOn(Lesson, "find").mockReturnValue(chainResult([{ _id: "l1" }]));
    jest.spyOn(Video, "find").mockReturnValue(chainResult([]));
    jest.spyOn(Progress, "findOne").mockResolvedValue({ completedLessonIds: ["l1"] });

    const res = await issueCertificateIfEligible("s1", "c1");
    expect(res.error).toBeDefined();
    expect(res.error.status).toBe(400);
    expect(res.error.message).toMatch(/instructor marks the course complete/i);
  });

  // 14. Verifies issueCertificateIfEligible rejects non-enrolled students (403) and incomplete lessons (400).
  test("14. issueCertificateIfEligible rejects unenrolled students with 403 and incomplete progress with 400", async () => {
    jest.spyOn(Course, "findById").mockReturnValue(
      chainResult({ _id: "c1", status: "published", isContentComplete: true })
    );
    jest.spyOn(User, "findById").mockResolvedValue({ _id: "s1", name: "Ada" });
    jest.spyOn(Enrollment, "findOne").mockResolvedValue(null);
    jest.spyOn(Lesson, "find").mockReturnValue(chainResult([{ _id: "l1" }]));
    jest.spyOn(Video, "find").mockReturnValue(chainResult([]));
    jest.spyOn(Progress, "findOne").mockResolvedValue(null);

    const notEnrolled = await issueCertificateIfEligible("s1", "c1");
    expect(notEnrolled.error.status).toBe(403);

    Enrollment.findOne.mockResolvedValue({ _id: "enr1", hasAccess: true });
    Lesson.find.mockReturnValue(chainResult([{ _id: "l1" }, { _id: "l2" }]));
    Progress.findOne.mockResolvedValue({ completedLessonIds: ["l1"] });

    const incomplete = await issueCertificateIfEligible("s1", "c1");
    expect(incomplete.error.status).toBe(400);
    expect(incomplete.error.message).toMatch(/complete all published lessons/i);
  });

  // 15. Verifies issueCertificateIfEligible issues a new certificate and prevents duplicate issuance.
  test("15. issueCertificateIfEligible issues verified certificate at 100% completion and reuses existing", async () => {
    jest.spyOn(Course, "findById").mockReturnValue(
      chainResult({
        _id: "c1",
        title: "Algorithms",
        category: "Computer Science",
        status: "published",
        isContentComplete: true,
        instructorId: { name: "Prof. Turing" },
      })
    );
    jest.spyOn(User, "findById").mockResolvedValue({ _id: "s1", name: "Ada Lovelace" });
    jest.spyOn(Enrollment, "findOne").mockResolvedValue({ _id: "enr1", hasAccess: true });
    jest.spyOn(Lesson, "find").mockReturnValue(chainResult([{ _id: "l1" }]));
    jest.spyOn(Video, "find").mockReturnValue(chainResult([]));
    jest.spyOn(Progress, "findOne").mockResolvedValue({
      completedLessonIds: ["l1"],
      completedAt: new Date("2026-12-01T00:00:00Z"),
    });
    jest.spyOn(Certificate, "findOne").mockResolvedValue(null);
    const createSpy = jest.spyOn(Certificate, "create").mockResolvedValue({
      certificateId: "LF-2026-ABCDEF12",
      studentName: "Ada Lovelace",
      courseTitle: "Algorithms",
    });

    const first = await issueCertificateIfEligible("s1", "c1");
    expect(first.alreadyIssued).toBe(false);
    expect(first.certificate.certificateId).toBe("LF-2026-ABCDEF12");
    expect(createSpy).toHaveBeenCalledTimes(1);

    Certificate.findOne.mockResolvedValue(first.certificate);
    const second = await issueCertificateIfEligible("s1", "c1");
    expect(second.alreadyIssued).toBe(true);
    expect(createSpy).toHaveBeenCalledTimes(1);
  });
});
