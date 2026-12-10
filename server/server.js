const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { PORT, CLIENT_ORIGIN, MONGO_URI } = require("./config/env");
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
app.set("trust proxy", 1);

const distDir = path.resolve(__dirname, "../dist");
const distIndexPath = path.join(distDir, "index.html");
const hasFrontendBundle = fs.existsSync(distIndexPath);

const allowedOrigins = String(CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// 1. Global Pre-processing Middleware Pipeline
app.use((req, res, next) => {
  const host = req.get("host");
  const requestOrigins = host ? [`https://${host}`, `http://${host}`] : [];

  return cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/+$/, "");
      if (
        allowedOrigins.includes("*") ||
        allowedOrigins.includes(normalizedOrigin) ||
        requestOrigins.includes(normalizedOrigin)
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })(req, res, next);
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger); // Node.js stream-based file & console access logger

// 2. API Route Mounts (mounted on both /api and / for single-service & split-service compatibility)
const apiRouter = express.Router();
apiRouter.use("/auth", authRoutes);
apiRouter.use("/admin", adminRoutes);
apiRouter.use("/users", userRoutes);
apiRouter.use("/courses", courseRoutes);
apiRouter.use("/videos", videoRoutes);
apiRouter.use("/notifications", notificationRoutes);
apiRouter.use("/system", systemRoutes);
apiRouter.use("/activity-logs", activityLogRoutes);
apiRouter.use("/progress", progressRoutes);
apiRouter.use("/certificates", certificateRoutes);
apiRouter.use("/lessons", lessonRoutes);
apiRouter.use("/quizzes", quizRoutes);
apiRouter.use("/ai", aiRoutes);
apiRouter.use("/student-ai-quizzes", studentAiQuizRoutes);
apiRouter.use("/contact-reports", contactReportRoutes);
apiRouter.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api", apiRouter);

// Health check endpoint at root (used by Render and local probes)
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});
app.get("/favicon.ico", (req, res) => {
  res.status(204).end();
});

if (hasFrontendBundle) {
  app.use(express.static(distDir));
  // Serve React SPA for browser HTML page navigations before root API routes
  app.use((req, res, next) => {
    if (
      req.method === "GET" &&
      !req.path.startsWith("/api") &&
      req.path !== "/health" &&
      (req.get("accept") || "").includes("text/html")
    ) {
      return res.sendFile(distIndexPath);
    }
    return next();
  });
}

app.use("/", apiRouter);

app.get("/", (req, res) => {
  if (hasFrontendBundle && (req.get("accept") || "").includes("text/html")) {
    return res.sendFile(distIndexPath);
  }
  return res.json({ message: "LearnFlow API is running", status: "active" });
});

// 3. Centralized Error Handling Pipeline (Must be after route definitions)
app.use(notFound);      // Catches unmatched 404 routes
app.use(errorHandler);  // Formats errors into consistent JSON

// 4. Start Server
let server;
const isStaticOnlyContainer = hasFrontendBundle && !MONGO_URI;

if (isStaticOnlyContainer) {
  const staticPort = parseInt(process.env.PORT, 10) || 80;
  server = app.listen(staticPort, () => {
    console.log(`[SERVER] LearnFlow frontend static server running on port ${staticPort}`);
  });
} else {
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
}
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

