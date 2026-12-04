const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/authMiddleware");
const {
  listAllUsers,
  updateUserAccount,
  deleteUserAccount,
  listInstructorCourses,
  createCourseForInstructor,
  deleteCourseAsAdmin,
  listAllEnrollments,
  listStudentEnrollments,
  grantStudentEnrollment,
  updateEnrollmentAccess,
  deleteEnrollmentAsAdmin,
} = require("../controllers/adminController");

// Every /admin endpoint requires a valid JWT with role === "admin"
router.use(authenticate, authorize("admin"));

// Account management
router.get("/users", listAllUsers);
router.patch("/users/:id", updateUserAccount);
router.delete("/users/:id", deleteUserAccount);

// Per-instructor course management
router.get("/instructors/:instructorId/courses", listInstructorCourses);
router.post("/instructors/:instructorId/courses", createCourseForInstructor);
router.delete("/courses/:courseId", deleteCourseAsAdmin);

// Student enrollment & course access management
router.get("/enrollments", listAllEnrollments);
router.get("/students/:studentId/enrollments", listStudentEnrollments);
router.post("/students/:studentId/enrollments", grantStudentEnrollment);
router.patch("/enrollments/:enrollmentId", updateEnrollmentAccess);
router.delete("/enrollments/:enrollmentId", deleteEnrollmentAsAdmin);

module.exports = router;
