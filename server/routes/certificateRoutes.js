const express = require("express");
const router = express.Router();
const {
  getMyCertificates,
  issueCourseCertificate,
  verifyCertificate,
} = require("../controllers/certificateController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

router.get("/my", authenticate, authorize("student"), getMyCertificates);
router.post("/course/:courseId", authenticate, authorize("student"), issueCourseCertificate);
router.get("/verify/:certificateId", verifyCertificate);

module.exports = router;
