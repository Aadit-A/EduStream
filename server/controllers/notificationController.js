const Notification = require("../models/Notification");
const { verifyToken } = require("../utils/jwt");
const {
  registerSseClient,
  unregisterSseClient,
} = require("../services/notificationService");

/**
 * Establish a Server-Sent Events (SSE) stream for real-time notifications
 * GET /notifications/stream?token=...
 */
const streamNotifications = (req, res) => {
  const authHeader = req.get("authorization") || req.headers.authorization || "";
  const [scheme, bearerToken] = authHeader.split(" ");
  const token = (scheme === "Bearer" && bearerToken) || req.query?.token;

  if (!token || typeof token !== "string") {
    return res.status(401).json({ message: "Authentication required." });
  }

  let user;
  try {
    user = verifyToken(token);
  } catch {
    return res.status(401).json({ message: "Invalid or expired access token." });
  }

  const userId = user.sub || user.id;

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  registerSseClient(userId, res);

  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    unregisterSseClient(userId, res);
  });
};

/**
 * Get the authenticated user's notifications
 * GET /notifications
 */
const getMyNotifications = async (req, res, next) => {
  try {
    const userId = req.user.sub || req.user.id;
    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({ notifications, unreadCount });
  } catch (error) {
    return next(error);
  }
};

/**
 * Mark a single notification as read (scoped to authenticated user)
 * PATCH /notifications/:id/read
 */
const markNotificationRead = async (req, res, next) => {
  try {
    const userId = req.user.sub || req.user.id;
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId },
      { isRead: true },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: "Notification not found." });
    }
    return res.json(updated);
  } catch (error) {
    return next(error);
  }
};

/**
 * Mark all notifications as read for the authenticated user
 * PATCH /notifications/read-all
 */
const markAllNotificationsRead = async (req, res, next) => {
  try {
    const userId = req.user.sub || req.user.id;
    await Notification.updateMany({ userId, isRead: false }, { isRead: true });
    return res.json({ message: "All notifications marked as read." });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  streamNotifications,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
