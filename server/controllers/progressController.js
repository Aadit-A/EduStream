const Progress = require("../models/Progress");
const Course = require("../models/Course");
const Video = require("../models/Video");
const Lesson = require("../models/Lesson");
const Enrollment = require("../models/Enrollment");
const Certificate = require("../models/Certificate");
const { issueCertificateIfEligible } = require("./certificateController");

// Computes valid completed items and overall completion percentage.
function computeCompletion(completedIds, publishedIds) {
  const publishedSet = new Set(publishedIds.map((id) => String(id)));
  const validCompleted = completedIds.filter((id) => publishedSet.has(String(id)));
  const total = publishedIds.length;
  const percent = total === 0 ? 0 : Math.round((validCompleted.length / total) * 100);
  return { validCompleted, total, percent, isCompleted: total > 0 && validCompleted.length >= total };
}

// Merges lesson and standalone video completion metrics for a course.
function getUnifiedProgressStats(progress, publishedLessons, publishedVideos) {
  const linkedVideoIds = new Set(
    publishedLessons
      .map((l) => (l.videoId ? String(l.videoId) : null))
      .filter(Boolean)
  );
  const standaloneVideos = publishedVideos.filter(
    (v) => !linkedVideoIds.has(String(v._id))
  );

  const lessonDone = computeCompletion(
    progress?.completedLessonIds || [],
    publishedLessons.map((l) => l._id)
  );
  const standaloneDone = computeCompletion(
    progress?.completedVideoIds || [],
    standaloneVideos.map((v) => v._id)
  );

  const total = lessonDone.total + standaloneDone.total;
  const completedItemIds = [
    ...lessonDone.validCompleted.map((id) => String(id)),
    ...standaloneDone.validCompleted.map((id) => String(id)),
  ];
  const percent = total === 0 ? 0 : Math.round((completedItemIds.length / total) * 100);
  return {
    validCompletedLessons: lessonDone.validCompleted,
    completedItemIds,
    total,
    percent,
    isCompleted: total > 0 && completedItemIds.length >= total,
  };
}

// Formats course progress and certificate status for API responses.
function formatProgressResponse({ courseId, progress, publishedLessons, publishedVideos, certificate }) {
  const { completedItemIds, total, percent, isCompleted } = getUnifiedProgressStats(
    progress,
    publishedLessons,
    publishedVideos
  );

  return {
    courseId,
    completedVideoIds: (progress?.completedVideoIds || []).map((id) => String(id)),
    completedLessonIds: (progress?.completedLessonIds || []).map((id) => String(id)),
    completedItemIds,
    lastWatchedVideoId: progress?.lastWatchedVideoId ? String(progress.lastWatchedVideoId) : null,
    lastPositionSeconds: progress?.lastPositionSeconds || 0,
    totalPublishedItems: total,
    totalPublishedVideos: publishedVideos.length,
    completionPercent: percent,
    isCompleted,
    completedAt: progress?.completedAt || null,
    certificate: certificate || null,
  };
}

// GET /progress/course/:courseId — get student's progress & certificate status for a course
const getCourseProgress = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const { courseId } = req.params;

    const [course, publishedLessons, publishedVideos, progress, certificate] = await Promise.all([
      Course.findById(courseId).select("isContentComplete"),
      Lesson.find({ courseId, isPublished: true }).select("_id videoId"),
      Video.find({ courseId, isPublished: true }).select("_id"),
      Progress.findOne({ studentId, courseId }),
      Certificate.findOne({ studentId, courseId }),
    ]);

    const resData = formatProgressResponse({
      courseId,
      progress,
      publishedLessons,
      publishedVideos,
      certificate,
    });
    resData.isCourseContentComplete = Boolean(course?.isContentComplete);
    return res.json(resData);
  } catch (error) {
    return next(error);
  }
};

// POST /progress/course/:courseId/lessons/:lessonId/complete — mark/unmark a structured lesson complete
const toggleLessonComplete = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const { courseId, lessonId } = req.params;
    const completed = req.body?.completed !== false;

    const enrollment = await Enrollment.findOne({ studentId, courseId, hasAccess: true });
    if (!enrollment) {
      return res.status(403).json({ message: "Active enrollment is required to track progress." });
    }

    const lesson = await Lesson.findOne({ _id: lessonId, courseId, isPublished: true });
    if (!lesson) {
      return res.status(404).json({ message: "Published lesson not found for this course." });
    }

    let progress = await Progress.findOne({ studentId, courseId });
    if (!progress) {
      progress = new Progress({ studentId, courseId, completedLessonIds: [], completedVideoIds: [] });
    }

    const lessonSet = new Set((progress.completedLessonIds || []).map((id) => String(id)));
    if (completed) {
      lessonSet.add(String(lessonId));
    } else {
      lessonSet.delete(String(lessonId));
    }

    if (lesson.videoId) {
      const videoSet = new Set((progress.completedVideoIds || []).map((id) => String(id)));
      if (completed) videoSet.add(String(lesson.videoId));
      else videoSet.delete(String(lesson.videoId));
      progress.completedVideoIds = Array.from(videoSet);
    }

    const [publishedLessons, publishedVideos] = await Promise.all([
      Lesson.find({ courseId, isPublished: true }).select("_id videoId"),
      Video.find({ courseId, isPublished: true }).select("_id"),
    ]);

    progress.completedLessonIds = Array.from(lessonSet);
    const { validCompletedLessons, percent, isCompleted } = getUnifiedProgressStats(
      progress,
      publishedLessons,
      publishedVideos
    );

    progress.completedLessonIds = validCompletedLessons;
    progress.completionPercent = percent;
    if (isCompleted && !progress.completedAt) {
      progress.completedAt = new Date();
    } else if (!isCompleted) {
      progress.completedAt = null;
    }

    await progress.save();

    let certificate = await Certificate.findOne({ studentId, courseId });
    const courseDoc = await Course.findById(courseId).select("isContentComplete");
    if (isCompleted && courseDoc?.isContentComplete && !certificate) {
      const issued = await issueCertificateIfEligible(studentId, courseId);
      if (issued?.certificate) {
        certificate = issued.certificate;
      }
    }

    const resData = formatProgressResponse({
      courseId,
      progress,
      publishedLessons,
      publishedVideos,
      certificate,
    });
    resData.isCourseContentComplete = Boolean(courseDoc?.isContentComplete);
    return res.json(resData);
  } catch (error) {
    return next(error);
  }
};

// POST /progress/course/:courseId/videos/:videoId/complete — mark/unmark a video lesson complete
const toggleVideoComplete = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const { courseId, videoId } = req.params;
    const completed = req.body?.completed !== false;

    const enrollment = await Enrollment.findOne({ studentId, courseId, hasAccess: true });
    if (!enrollment) {
      return res.status(403).json({ message: "Active enrollment is required to track progress." });
    }

    const video = await Video.findOne({ _id: videoId, courseId, isPublished: true });
    if (!video) {
      return res.status(404).json({ message: "Published lesson video not found for this course." });
    }

    let progress = await Progress.findOne({ studentId, courseId });
    if (!progress) {
      progress = new Progress({ studentId, courseId, completedVideoIds: [], completedLessonIds: [] });
    }

    const currentIds = new Set((progress.completedVideoIds || []).map((id) => String(id)));
    if (completed) {
      currentIds.add(String(videoId));
    } else {
      currentIds.delete(String(videoId));
    }
    progress.completedVideoIds = Array.from(currentIds);

    // Also sync any matching structured Lesson that wraps this video
    const matchingLessons = await Lesson.find({ courseId, videoId, isPublished: true }).select("_id");
    if (matchingLessons.length > 0) {
      const lessonSet = new Set((progress.completedLessonIds || []).map((id) => String(id)));
      matchingLessons.forEach((l) => {
        if (completed) lessonSet.add(String(l._id));
        else lessonSet.delete(String(l._id));
      });
      progress.completedLessonIds = Array.from(lessonSet);
    }

    const [publishedLessons, publishedVideos] = await Promise.all([
      Lesson.find({ courseId, isPublished: true }).select("_id videoId"),
      Video.find({ courseId, isPublished: true }).select("_id"),
    ]);

    const { percent, isCompleted } = getUnifiedProgressStats(
      progress,
      publishedLessons,
      publishedVideos
    );

    progress.completionPercent = percent;
    progress.lastWatchedVideoId = videoId;
    if (isCompleted && !progress.completedAt) {
      progress.completedAt = new Date();
    } else if (!isCompleted) {
      progress.completedAt = null;
    }

    await progress.save();

    let certificate = await Certificate.findOne({ studentId, courseId });
    const courseDoc = await Course.findById(courseId).select("isContentComplete");
    if (isCompleted && courseDoc?.isContentComplete && !certificate) {
      const issued = await issueCertificateIfEligible(studentId, courseId);
      if (issued?.certificate) {
        certificate = issued.certificate;
      }
    }

    const resData = formatProgressResponse({
      courseId,
      progress,
      publishedLessons,
      publishedVideos,
      certificate,
    });
    resData.isCourseContentComplete = Boolean(courseDoc?.isContentComplete);
    return res.json(resData);
  } catch (error) {
    return next(error);
  }
};

// PATCH /progress/course/:courseId/videos/:videoId/timestamp — save resume playback timestamp
const updateVideoTimestamp = async (req, res, next) => {
  try {
    const studentId = req.user.sub || req.user.id;
    const { courseId, videoId } = req.params;
    const positionSeconds = Math.max(0, Math.floor(Number(req.body?.positionSeconds) || 0));

    const enrollment = await Enrollment.findOne({ studentId, courseId, hasAccess: true });
    if (!enrollment) {
      return res.status(403).json({ message: "Active enrollment is required." });
    }

    const progress = await Progress.findOneAndUpdate(
      { studentId, courseId },
      {
        $set: {
          lastWatchedVideoId: videoId,
          lastPositionSeconds: positionSeconds,
        },
      },
      { upsert: true, new: true }
    );

    return res.json({
      lastWatchedVideoId: progress.lastWatchedVideoId ? String(progress.lastWatchedVideoId) : null,
      lastPositionSeconds: progress.lastPositionSeconds,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  computeCompletion,
  getUnifiedProgressStats,
  getCourseProgress,
  toggleLessonComplete,
  toggleVideoComplete,
  updateVideoTimestamp,
};
