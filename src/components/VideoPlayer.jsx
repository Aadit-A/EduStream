import React, { useRef, useEffect } from "react";
import { getVideoStreamUrl } from "../api/api.js";

// Renders the HTML5 video player with resume seek, progress tracking, and fullscreen.
export default function VideoPlayer({
  video,
  lessonLabel,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  initialTime = 0,
  onTimeProgress,
  onEnded,
}) {
  const videoRef = useRef(null);
  const shellRef = useRef(null);
  const lastReportedRef = useRef(0);

  useEffect(() => {
    lastReportedRef.current = 0;
  }, [video?.id]);

  if (!video) return null;

  const streamUrl = getVideoStreamUrl(video.id);

  // Seeks the video element to the student's last saved playback timestamp.
  const handleLoadedMetadata = () => {
    if (videoRef.current && initialTime > 0 && Number.isFinite(initialTime)) {
      const duration = videoRef.current.duration || 0;
      if (!duration || initialTime < duration - 2) {
        videoRef.current.currentTime = initialTime;
      }
    }
  };

  // Throttles playback position updates every five seconds for resume support.
  const handleTimeUpdate = () => {
    if (!onTimeProgress || !videoRef.current) return;
    const current = Math.floor(videoRef.current.currentTime || 0);
    if (Math.abs(current - lastReportedRef.current) >= 5) {
      lastReportedRef.current = current;
      onTimeProgress(current);
    }
  };

  // Requests browser fullscreen playback for the active video player.
  const handleFullscreen = () => {
    const videoEl = videoRef.current;
    const shellEl = shellRef.current;

    if (videoEl?.webkitEnterFullscreen) {
      videoEl.webkitEnterFullscreen();
      return;
    }

    const target = videoEl || shellEl;
    if (!target) return;

    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    } else if (target.webkitRequestFullscreen) {
      target.webkitRequestFullscreen();
    } else if (target.msRequestFullscreen) {
      target.msRequestFullscreen();
    }
  };

  return (
    <div className="video-player-card" ref={shellRef}>
      <div className="video-player-shell">
        <video
          ref={videoRef}
          key={video.id}
          src={streamUrl}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          className="video-element"
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => onEnded && onEnded(video)}
        >
          Your browser does not support HTML5 video playback.
        </video>
      </div>

      <div className="video-player-footer">
        <div>
          <p className="eyebrow" style={{ marginBottom: "0.25rem" }}>
            {lessonLabel || "Now Playing"}
          </p>
          <h3 className="video-player-title">{video.title}</h3>
          {video.description && (
            <p className="video-player-desc">{video.description}</p>
          )}
        </div>
        <div className="video-player-controls">
          {(onPrevious || onNext) && (
            <>
              <button
                type="button"
                className="button secondary"
                disabled={!hasPrevious}
                onClick={onPrevious}
              >
                Previous
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={!hasNext}
                onClick={onNext}
              >
                Next
              </button>
            </>
          )}
          <button
            type="button"
            className="button video-fullscreen-btn"
            onClick={handleFullscreen}
            aria-label="Watch video in fullscreen"
          >
            Fullscreen
          </button>
        </div>
      </div>
    </div>
  );
}
