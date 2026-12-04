import React, { useRef } from "react";
import { getVideoStreamUrl } from "../api/api.js";

export default function VideoPlayer({
  video,
  lessonLabel,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
}) {
  const videoRef = useRef(null);
  const shellRef = useRef(null);

  if (!video) return null;

  const streamUrl = getVideoStreamUrl(video.id);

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
