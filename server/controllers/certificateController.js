const Certificate = require("../models/Certificate");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const Progress = require("../models/Progress");
const User = require("../models/User");
const Video = require("../models/Video");
const Lesson = require("../models/Lesson");

/**
 * Shared helper: Issues (or returns existing) Verified Certificate if student
 * is actively enrolled and has completed all published curriculum items in the course.
 */
async function issueCertificateIfEligible(studentId, courseId) {
  const [course, student, enrollment, publishedLessons, publishedVideos, progress] =
    await Promise.all([
      Course.findById(courseId).populate("instructorId", "name"),
      User.findById(studentId),
      Enrollment.findOne({ studentId, courseId, hasAccess: true }),
      Lesson.find({ courseId, isPublished: true }).select("_id"),
      Video.find({ courseId, isPublished: true }).select("_id"),
      Progress.findOne({ studentId, courseId }),
    ]);

  if (!course || course.status !== "published") {
    return { error: { status: 404, message: "Published course not found." } };
  }
  if (!student) {
    return { error: { status: 404, message: "Student account not found." } };
  }
  if (!enrollment) {
    return { error: { status: 403, message: "Active enrollment is required for a certificate." } };
  }
  if (!course.isContentComplete) {
    return {
      error: {
        status: 400,
        message:
          "More modules are still being added by the instructor. Certificates unlock once the instructor marks the course complete.",
      },
    };
  }

  let allCompleted = false;
  if (publishedLessons.length > 0) {
    const completedLessons = new Set((progress?.completedLessonIds || []).map((id) => String(id)));
    allCompleted = publishedLessons.every((l) => completedLessons.has(String(l._id)));
  } else if (publishedVideos.length > 0) {
    const completedVideos = new Set((progress?.completedVideoIds || []).map((id) => String(id)));
    allCompleted = publishedVideos.every((v) => completedVideos.has(String(v._id)));
  } else {
    return {
      error: {
        status: 400,
        message: "Certificates are issued once a course has published lessons and you complete them.",
      },
    };
  }

  if (!allCompleted) {
    return {
      error: {
        status: 400,
        message: "Complete all published lessons in this course to earn your certificate.",
      },
    };
  }

  let existing = await Certificate.findOne({ studentId, courseId });
  if (existing) {
    return { certificate: existing, alreadyIssued: true };
  }

  const instructorName = course.instructorId?.name || "EduStream Faculty";
  const certificate = await Certificate.create({
    studentId,
    courseId,
    studentName: student.name,
    courseTitle: course.title,
    courseCategory: course.category || "General",
    instructorName,
    issuedAt: progress?.completedAt || new Date(),
  });

  return { certificate, alreadyIssued: false };
}

// GET /certificates/my — list all certificates earned by authenticated student
const getMyCertificates = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const certificates = await Certificate.find({ studentId }).sort({ issuedAt: -1 });
    return res.json(certificates);
  } catch (error) {
    return next(error);
  }
};

// POST /certificates/course/:courseId — claim/issue certificate once 100% complete
const issueCourseCertificate = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const { courseId } = req.params;

    const result = await issueCertificateIfEligible(studentId, courseId);
    if (result.error) {
      return res.status(result.error.status).json({ message: result.error.message });
    }

    return res.status(result.alreadyIssued ? 200 : 201).json(result.certificate);
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await Certificate.findOne({
        studentId: req.user.sub || req.user.id,
        courseId: req.params.courseId,
      });
      if (existing) return res.json(existing);
    }
    return next(error);
  }
};

// GET /certificates/verify/:certificateId — public verification lookup
const verifyCertificate = async (req, res, next) => {
  try {
    const code = String(req.params.certificateId || "").trim().toUpperCase();
    const certificate = await Certificate.findOne({ certificateId: code });

    if (!certificate) {
      return res.status(404).json({
        valid: false,
        message: "No verified certificate found with this ID.",
      });
    }

    return res.json({
      valid: true,
      certificate,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  issueCertificateIfEligible,
  getMyCertificates,
  issueCourseCertificate,
  verifyCertificate,
};
