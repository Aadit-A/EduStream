import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { animate, stagger } from "animejs";
import CourseCover, { getCourseVisuals } from "./CourseCover.jsx";
import EmptyState from "./EmptyState.jsx";
import SpecularButton from "./SpecularButton.jsx";
import Magnet from "./Magnet.jsx";

// Calculate 3D curved arc transform relative to active center volume
function getArcTransform(offset) {
  if (offset === 0) {
    return {
      x: 0,
      y: -8,
      z: 240,
      rotateY: 0,
      scale: 1,
      brightness: 1,
      zIndex: 40,
    };
  }

  const dist = Math.abs(offset);
  const sign = Math.sign(offset);

  // Position 3/4 angled books smoothly on both sides of the 226px center volume
  let x = sign * 216;
  for (let step = 2; step <= dist; step++) {
    x += sign * (104 * Math.pow(0.86, step - 1));
  }

  // Keep all Z values strictly positive (>= 10) for reliable 3D hit-testing
  const z = Math.max(10, 145 - (dist - 1) * 18);
  const y = Math.min(18, (dist - 1) * 3.5);
  const scale = Math.max(0.54, Math.pow(0.87, dist));
  // 3/4 angle: shows both the spine binding AND an angled slice of the illustrated front cover
  const rotateY = sign * Math.min(54, 44 + (dist - 1) * 3);
  const brightness = Math.max(0.62, 1 - dist * 0.065);
  const zIndex = Math.max(2, 35 - dist);

  return { x, y, z, rotateY, scale, brightness, zIndex };
}

// Renders the interactive 3D curved book shelf for browsing published courses.
export default function CourseShelf({ courses = [] }) {
  const navigate = useNavigate();
  const touchStartX = useRef(null);
  const sectionRef = useRef(null);
  const captionRef = useRef(null);
  const hasAnimatedEntrance = useRef(false);

  // Default to the middle course so 3 courses sit symmetrically (Left - Center - Right)
  const [activeIndex, setActiveIndex] = useState(() =>
    courses.length > 0 ? Math.floor(courses.length / 2) : 0
  );
  const [openingId, setOpeningId] = useState(null);

  // Keep activeIndex in bounds when course list updates (e.g. sorting A-Z / Z-A)
  useEffect(() => {
    if (courses.length === 0) {
      setActiveIndex(0);
    } else {
      setActiveIndex(Math.floor(courses.length / 2));
    }
  }, [courses.length]);

  const safeIndex =
    courses.length > 0 ? Math.min(Math.max(activeIndex, 0), courses.length - 1) : 0;
  const activeCourse = courses[safeIndex] || null;

  // Anime.js initial staggered entrance for the curved archive stage
  useEffect(() => {
    if (courses.length === 0 || hasAnimatedEntrance.current) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    hasAnimatedEntrance.current = true;
    const scopeEl = sectionRef.current;
    if (!scopeEl) return;

    const halftoneEls = scopeEl.querySelectorAll(".arc-halftone span");
    if (halftoneEls.length) {
      animate(halftoneEls, {
        opacity: [0, 1],
        translateY: [24, 0],
        duration: 900,
        delay: stagger(70),
        ease: "outExpo",
      });
    }

    const shadowEl = scopeEl.querySelector(".arc-floor-shadow");
    if (shadowEl) {
      animate(shadowEl, {
        opacity: [0, 1],
        scaleX: [0.65, 1],
        duration: 850,
        ease: "outQuart",
      });
    }
  }, [courses.length]);

  // Anime.js smooth caption transition whenever the active center volume changes
  useEffect(() => {
    if (!captionRef.current || !activeCourse) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const items = captionRef.current.querySelectorAll(".arc-caption-anim");
    if (items.length) {
      animate(items, {
        opacity: [0, 1],
        translateY: [10, 0],
        duration: 420,
        delay: stagger(45),
        ease: "outCubic",
      });
    }
  }, [safeIndex, activeCourse?.id]);

  const openCourseDetails = useCallback(
    (courseId) => {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReducedMotion) {
        navigate(`/course-details?id=${encodeURIComponent(courseId || "")}`);
        return;
      }

      setOpeningId(courseId);
      setTimeout(() => {
        navigate(`/course-details?id=${encodeURIComponent(courseId || "")}`);
      }, 240);
    },
    [navigate]
  );

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => Math.min(courses.length - 1, prev + 1));
  }, [courses.length]);

  // Keyboard navigation across the curved archive
  useEffect(() => {
    const handleKey = (e) => {
      if (courses.length === 0) return;
      const tag = document.activeElement?.tagName;
      if (tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [courses.length, goPrev, goNext]);

  // Records the initial horizontal touch position for swipe navigation.
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  // Detects swipe direction and advances or rewinds the selected course volume.
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta > 40) goPrev();
    else if (delta < -40) goNext();
    touchStartX.current = null;
  };

  if (courses.length === 0) {
    return (
      <section className="arc-section arc-section-empty" aria-label="Curved Learning Archive">
        <div className="arc-halftone arc-halftone-left" aria-hidden="true">
          <span>E</span>
          <span>D</span>
          <span>U</span>
        </div>
        <div className="arc-halftone arc-halftone-right" aria-hidden="true">
          <span>A</span>
          <span>R</span>
          <span>C</span>
        </div>
        <EmptyState
          title="Your library awaits."
          message="New courses will appear here as instructors publish them."
          variant="shelf"
        />
      </section>
    );
  }

  const activeTitle = activeCourse?.title || "Untitled Course";
  const activeCategory = activeCourse?.category || "General";
  const activeDesc =
    activeCourse?.description || "Open this volume to read the complete course overview.";
  const activeDate = activeCourse?.createdAt
    ? new Date(activeCourse.createdAt).getFullYear()
    : "ARCHIVE";

  return (
    <section
      ref={sectionRef}
      className="arc-section"
      aria-label="Interactive 3D Learning Archive"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Giant Low-Opacity Halftone Typography Behind the Books */}
      <div className="arc-halftone arc-halftone-left" aria-hidden="true">
        <span>E</span>
        <span>D</span>
        <span>U</span>
      </div>
      <div className="arc-halftone arc-halftone-right" aria-hidden="true">
        <span>A</span>
        <span>R</span>
        <span>C</span>
      </div>

      {/* Full-Width 3D Perspective Stage */}
      <div className="arc-stage" role="list" aria-label="Course volumes">
        {courses.map((course, idx) => {
          const offset = idx - safeIndex;
          const isCenter = offset === 0;
          const isOpening = openingId === course.id;
          const title = course.title || "Untitled Course";
          const category = course.category || "General";
          const { palette } = getCourseVisuals(title, category);
          const { x, y, z, rotateY, scale, brightness, zIndex } = getArcTransform(offset);

          const isVisible = Math.abs(offset) <= 8;

          return (
            <button
              key={course.id}
              type="button"
              role="listitem"
              className={[
                "arc-book",
                isCenter ? "is-center" : "is-side",
                isOpening ? "is-opening" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{
                zIndex,
                opacity: isVisible ? 1 : 0,
                pointerEvents: isVisible ? "auto" : "none",
                transform: `translate3d(calc(-50% + ${x}px), calc(-50% + ${y}px), ${z}px) rotateY(${rotateY}deg) scale(${
                  isOpening ? 1.09 : scale
                })`,
                "--book-shade": isCenter ? 0 : Math.min(0.42, (1 - brightness) * 0.9),
                "--spine-bg": palette.spineBg,
                "--spine-cover-bg": palette.bg,
                "--spine-ink": palette.ink,
                "--spine-accent": palette.accent,
                "--spine-muted": palette.muted,
              }}
              onClick={() => {
                if (isCenter) {
                  openCourseDetails(course.id);
                } else {
                  setActiveIndex(idx);
                }
              }}
              aria-current={isCenter ? "true" : undefined}
              aria-label={
                isCenter
                  ? `${title} (${category}) — selected volume. Click to open course details.`
                  : `${title} (${category}) — click to bring to center.`
              }
            >
              {isCenter ? (
                /* Center Active Volume: Front Cover Facing Visitor */
                <div className="arc-center-volume">
                  <div className="arc-volume-thickness" aria-hidden="true" />
                  <div className="arc-center-cover">
                    <CourseCover
                      title={title}
                      category={category}
                      editionNumber={idx + 1}
                    />
                  </div>
                </div>
              ) : (
                /* Side Volumes: 3/4 Angled Books (Spine + Connected Front Cover Slice) */
                <div className="arc-spine-volume">
                  <div className="arc-spine-face">
                    <span className="arc-spine-band" />
                    <span className="arc-spine-vol">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="arc-spine-title">{title}</span>
                    <span className="arc-spine-cat">
                      {category.slice(0, 4).toUpperCase()}
                    </span>
                    <span className="arc-spine-band" />
                  </div>
                  <div
                    className={`arc-spine-side ${offset < 0 ? "side-right" : "side-left"}`}
                    aria-hidden="true"
                  >
                    <CourseCover
                      title={title}
                      category={category}
                      editionNumber={idx + 1}
                    />
                    <div className="arc-hinge-shadow" />
                  </div>
                </div>
              )}
            </button>
          );
        })}

        {/* Large Soft Elliptical Floor Shadow */}
        <div className="arc-floor-shadow" aria-hidden="true" />
      </div>

      {/* Caption & Navigation Arrows Beneath Center Book */}
      <div className="arc-caption-bar">
        <button
          type="button"
          className="arc-nav-arrow"
          onClick={goPrev}
          disabled={safeIndex === 0}
          aria-label="Previous course volume"
        >
          ←
        </button>

        <div ref={captionRef} className="arc-caption-content" aria-live="polite">
          <h2 className="arc-caption-title arc-caption-anim">{activeTitle}</h2>
          <p className="arc-caption-desc arc-caption-anim">{activeDesc}</p>
          <div className="arc-caption-rule arc-caption-anim" aria-hidden="true" />
          <p className="arc-caption-meta arc-caption-anim">
            {activeDate} — {activeCategory.toUpperCase()} · VOL.{" "}
            {String(safeIndex + 1).padStart(2, "0")}
          </p>
          <Magnet padding={28} magnetStrength={0.16}>
            <SpecularButton
              size="sm"
              radius={3}
              tint="#1F3FB0"
              tintOpacity={0.14}
              textColor="#F4F2ED"
              lineColor="#8DA8FF"
              baseColor="#17181C"
              followMouse
              proximity={180}
              className="arc-caption-anim"
              onClick={() => openCourseDetails(activeCourse.id)}
            >
              Open Volume <span aria-hidden="true">→</span>
            </SpecularButton>
          </Magnet>
        </div>

        <button
          type="button"
          className="arc-nav-arrow"
          onClick={goNext}
          disabled={safeIndex >= courses.length - 1}
          aria-label="Next course volume"
        >
          →
        </button>
      </div>

      {/* Bottom Course Index Ruler */}
      <div className="arc-ruler-wrap" aria-label="Course index ruler">
        <div className="arc-ruler-track">
          <div className="arc-ruler-line" aria-hidden="true" />
          <div className="arc-ruler-ticks">
            {courses.map((course, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={course.id}
                  type="button"
                  className={`arc-ruler-tick ${isSelected ? "is-selected" : ""}`}
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Select volume ${idx + 1}: ${course.title}`}
                  title={course.title}
                >
                  <span className="arc-tick-mark" />
                  <span className="arc-tick-label">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="arc-ruler-footer">
          <span>LEARNFLOW — THE LEARNING ARCHIVE</span>
          <span>
            {String(safeIndex + 1).padStart(2, "0")} /{" "}
            {String(courses.length).padStart(2, "0")} VOLUMES
          </span>
        </div>
      </div>
    </section>
  );
}
