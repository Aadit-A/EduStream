const express = require("express");
const router = express.Router();
const { getActivityLogs } = require("../controllers/activityLogController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

// GET /activity-logs             — get all logs (admin only, newest first)
// GET /activity-logs?userId=xxx  — filter logs by who performed the action
// GET /activity-logs?courseId=xxx — filter logs by course
router.get("/", authenticate, authorize("admin"), getActivityLogs);

module.exports = router;
