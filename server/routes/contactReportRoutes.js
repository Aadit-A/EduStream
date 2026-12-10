const express = require("express");
const router = express.Router();
const {
  authenticate,
  optionalAuthenticate,
  authorize,
} = require("../middleware/authMiddleware");
const {
  createContactReport,
  listContactReports,
  updateContactReportStatus,
  deleteContactReport,
} = require("../controllers/contactReportController");

// Public/authenticated users can submit a report or complaint
router.post("/", optionalAuthenticate, createContactReport);

// Admin-only report management
router.get("/", authenticate, authorize("admin"), listContactReports);
router.patch("/:id", authenticate, authorize("admin"), updateContactReportStatus);
router.delete("/:id", authenticate, authorize("admin"), deleteContactReport);

module.exports = router;
