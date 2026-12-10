const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/authMiddleware");
const {
  listAllUsers,
  updateUserAccount,
  deleteUserAccount,
  listAllCourses,
  listInstructorCourses,
  createCourseForInstructor,
  updateCourseStatusAsAdmin,
  deleteCourseAsAdmin,
  getCourseContentAsAdmin,
  deleteVideoAsAdmin,
  deleteQuizAsAdmin,
  listAllEnrollments,
  listStudentEnrollments,
  grantStudentEnrollment,
  updateEnrollmentAccess,
  deleteEnrollmentAsAdmin,
  listStudentCertificates,
  deleteCertificateAsAdmin,
} = require("../controllers/adminController");

// Every /admin endpoint requires a valid JWT with role === "admin"
router.use(authenticate, authorize("admin"));

// Account management
router.get("/users", listAllUsers);
router.patch("/users/:id", updateUserAccount);
router.delete("/users/:id", deleteUserAccount);

// Course, status, video & quiz management
router.get("/courses", listAllCourses);
router.get("/instructors/:instructorId/courses", listInstructorCourses);
router.post("/instructors/:instructorId/courses", createCourseForInstructor);
router.patch("/courses/:courseId", updateCourseStatusAsAdmin);
router.delete("/courses/:courseId", deleteCourseAsAdmin);
router.get("/courses/:courseId/content", getCourseContentAsAdmin);
router.delete("/videos/:videoId", deleteVideoAsAdmin);
router.delete("/quizzes/:quizId", deleteQuizAsAdmin);

// Student enrollment & course access management
router.get("/enrollments", listAllEnrollments);
router.get("/students/:studentId/enrollments", listStudentEnrollments);
router.post("/students/:studentId/enrollments", grantStudentEnrollment);
router.patch("/enrollments/:enrollmentId", updateEnrollmentAccess);
router.delete("/enrollments/:enrollmentId", deleteEnrollmentAsAdmin);

// Student certificate management
router.get("/students/:studentId/certificates", listStudentCertificates);
router.delete("/certificates/:certificateId", deleteCertificateAsAdmin);

module.exports = router;
