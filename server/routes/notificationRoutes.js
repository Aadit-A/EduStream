const express = require("express");
const router = express.Router();
const { authenticate } = require("../middleware/authMiddleware");
const {
  streamNotifications,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require("../controllers/notificationController");

// GET /notifications/stream — SSE real-time notification stream
router.get("/stream", streamNotifications);

// GET /notifications — list notifications for authenticated user
router.get("/", authenticate, getMyNotifications);

// PATCH /notifications/read-all — mark all as read
router.patch("/read-all", authenticate, markAllNotificationsRead);

// PATCH /notifications/:id/read — mark single notification as read
router.patch("/:id/read", authenticate, markNotificationRead);

module.exports = router;
