const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Readable } = require("stream");
const mongoose = require("mongoose");
const { VIDEO_STORAGE_MODE } = require("../config/env");

const LOCAL_UPLOAD_DIR = path.resolve(__dirname, "../uploads/videos");

// Returns the MongoDB GridFS bucket instance for storing course videos.
function getGridFsBucket() {
  if (!mongoose.connection || !mongoose.connection.db) {
    throw new Error("MongoDB connection is not ready for GridFS.");
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "courseVideos",
  });
}

// Creates the local video upload directory if it does not already exist.
function ensureLocalUploadDir() {
  if (!fs.existsSync(LOCAL_UPLOAD_DIR)) {
    fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  }
}

/**
 * Saves an uploaded multer memory file to either MongoDB GridFS or local disk.
 */
async function saveVideoFile(file) {
  const safeExt = path.extname(file.originalname || ".mp4").replace(/[^a-zA-Z0-9.]/g, "") || ".mp4";
  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;

  if (VIDEO_STORAGE_MODE === "local") {
    ensureLocalUploadDir();
    const targetPath = path.join(LOCAL_UPLOAD_DIR, uniqueName);
    await fs.promises.writeFile(targetPath, file.buffer);
    return {
      storageType: "local",
      localFileName: uniqueName,
      mimeType: file.mimetype || "video/mp4",
      fileSize: file.size || file.buffer.length,
    };
  }

  const bucket = getGridFsBucket();
  const gridfsFileId = await new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(uniqueName, {
      contentType: file.mimetype || "video/mp4",
      metadata: {
        originalName: file.originalname,
      },
    });
    const readable = Readable.from(file.buffer);
    readable
      .pipe(uploadStream)
      .on("error", reject)
      .on("finish", () => resolve(uploadStream.id));
  });

  return {
    storageType: "gridfs",
    gridfsFileId,
    mimeType: file.mimetype || "video/mp4",
    fileSize: file.size || file.buffer.length,
  };
}

/**
 * Deletes the underlying video binary from GridFS or local disk.
 */
async function deleteVideoFile(video) {
  if (!video) return;

  if (video.storageType === "local" && video.localFileName) {
    const safeName = path.basename(video.localFileName);
    const filePath = path.join(LOCAL_UPLOAD_DIR, safeName);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath).catch(() => {});
    }
    return;
  }

  if (video.storageType === "gridfs" && video.gridfsFileId) {
    const bucket = getGridFsBucket();
    await bucket.delete(new mongoose.Types.ObjectId(video.gridfsFileId)).catch(() => {});
  }
}

/**
 * Parses HTTP Range header and streams video with 206 Partial Content support.
 */
function streamVideoWithRange(req, res, video) {
  const fileSize = video.fileSize;
  const contentType = video.mimeType || "video/mp4";
  const range = req.headers.range;

  let start = 0;
  let end = fileSize - 1;
  let statusCode = 200;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const parsedStart = parseInt(parts[0], 10);
    const parsedEnd = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (Number.isNaN(parsedStart) || parsedStart < 0 || parsedStart >= fileSize) {
      res.status(416).set("Content-Range", `bytes */${fileSize}`);
      return res.end();
    }

    start = parsedStart;
    end = Math.min(Number.isNaN(parsedEnd) ? fileSize - 1 : parsedEnd, fileSize - 1);
    statusCode = 206;
  }

  const chunkSize = end - start + 1;
  const headers = {
    "Accept-Ranges": "bytes",
    "Content-Length": chunkSize,
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=3600",
  };

  if (statusCode === 206) {
    headers["Content-Range"] = `bytes ${start}-${end}/${fileSize}`;
  }

  if (video.storageType === "local") {
    const safeName = path.basename(video.localFileName || "");
    const filePath = path.join(LOCAL_UPLOAD_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "Video file not found on disk." });
    }
    res.writeHead(statusCode, headers);
    const stream = fs.createReadStream(filePath, { start, end });
    stream.on("error", () => {
      if (!res.headersSent) res.status(500).end();
    });
    return stream.pipe(res);
  }

  const bucket = getGridFsBucket();
  res.writeHead(statusCode, headers);
  const downloadStream = bucket.openDownloadStream(
    new mongoose.Types.ObjectId(video.gridfsFileId),
    { start, end: end + 1 }
  );
  downloadStream.on("error", () => {
    if (!res.headersSent) res.status(404).json({ message: "Video stream unavailable." });
    else res.end();
  });
  return downloadStream.pipe(res);
}

module.exports = {
  saveVideoFile,
  deleteVideoFile,
  streamVideoWithRange,
};
