const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { PORT, CLIENT_ORIGIN } = require("./config/env");
const redisClient = require("./services/redisClient");
// Middleware
const requestLogger = require("./middleware/requestLogger");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
// Routers
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const userRoutes = require("./routes/userRoutes");
const courseRoutes = require("./routes/courseRoutes");
const videoRoutes = require("./routes/videoRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const systemRoutes = require("./routes/systemRoutes");
const activityLogRoutes = require("./routes/activityLogRoutes");
const progressRoutes = require("./routes/progressRoutes");
const certificateRoutes = require("./routes/certificateRoutes");
const lessonRoutes = require("./routes/lessonRoutes");
const quizRoutes = require("./routes/quizRoutes");
const aiRoutes = require("./routes/aiRoutes");
const studentAiQuizRoutes = require("./routes/studentAiQuizRoutes");
const contactReportRoutes = require("./routes/contactReportRoutes");
const app = express();
const allowedOrigins = String(CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// 1. Global Pre-processing Middleware Pipeline
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes("*") || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger); // Node.js stream-based file & console access logger
// 2. API Route Mounts
app.use("/auth", authRoutes);
app.use("/admin", adminRoutes);
app.use("/users", userRoutes);
app.use("/courses", courseRoutes);
app.use("/videos", videoRoutes);
app.use("/notifications", notificationRoutes);
app.use("/system", systemRoutes);
app.use("/activity-logs", activityLogRoutes);
app.use("/progress", progressRoutes);
app.use("/certificates", certificateRoutes);
app.use("/lessons", lessonRoutes);
app.use("/quizzes", quizRoutes);
app.use("/ai", aiRoutes);
app.use("/student-ai-quizzes", studentAiQuizRoutes);
app.use("/contact-reports", contactReportRoutes);
// Health check endpoints (used by Render and local probes)
app.get("/", (req, res) => {
  res.json({ message: "LearnFlow API is running", status: "active" });
});
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});
// 3. Centralized Error Handling Pipeline (Must be after route definitions)
app.use(notFound);      // Catches unmatched 404 routes
app.use(errorHandler);  // Formats errors into consistent JSON
// 4. Start Server after connecting to MongoDB
let server;
connectDB()
  .then(() => {
    if (redisClient) {
      redisClient.connect().catch((error) => {
        console.warn("[REDIS] Could not start:", error.code || error.name);
      });
    }
    server = app.listen(PORT, () => {
      console.log(`[SERVER] LearnFlow running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error(`[DATABASE ERROR] Failed to connect: ${err.message}`);
    process.exit(1);
  });
// 5. Graceful Shutdown Handlers (Node.js process events)
const handleGracefulShutdown = (signal) => {
  console.log(`\n[SERVER] ${signal} received. Closing HTTP server cleanly...`);
  if (server) {
    server.close(() => {
      console.log("[SERVER] HTTP server closed. Process exiting.");
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};
process.on("SIGINT", () => handleGracefulShutdown("SIGINT"));
process.on("SIGTERM", () => handleGracefulShutdown("SIGTERM"));
module.exports = app;

