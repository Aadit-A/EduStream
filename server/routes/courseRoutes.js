const express = require("express");
const router = express.Router();
const {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getMyEnrollments,
  enrollInCourse,
  unenrollFromCourse,
  getCourseStudents,
} = require("../controllers/courseController");
const { validateCourse } = require("../middleware/validate");
const {
  authenticate,
  optionalAuthenticate,
  authorize,
  checkCourseOwnership,
} = require("../middleware/authMiddleware");

// GET    /courses                — get courses (drafts hidden from public/students; supports ?search=&category=)
// GET    /courses/my-enrollments — get authenticated student's enrollments
// GET    /courses/:id            — get a single course with instructor details
// POST   /courses/:id/enroll     — enroll authenticated student in a published course
// DELETE /courses/:id/enroll     — self-service unenroll for authenticated student
// POST   /courses                — create a new course (instructor only)
// PATCH  /courses/:id            — update a course (instructor + course owner only)
// DELETE /courses/:id            — delete a course (instructor + course owner only)
router.get("/", optionalAuthenticate, getAllCourses);
router.get("/my-enrollments", authenticate, authorize("student"), getMyEnrollments);
router.get("/:id/students", authenticate, authorize("instructor"), checkCourseOwnership, getCourseStudents);
router.get("/:id", getCourseById);
router.post("/:id/enroll", authenticate, authorize("student"), enrollInCourse);
router.delete("/:id/enroll", authenticate, authorize("student"), unenrollFromCourse);
router.post("/", authenticate, authorize("instructor"), validateCourse, createCourse);
router.patch("/:id", authenticate, authorize("instructor"), checkCourseOwnership, updateCourse);
router.delete("/:id", authenticate, authorize("instructor"), checkCourseOwnership, deleteCourse);

module.exports = router;
