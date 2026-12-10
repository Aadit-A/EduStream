import React, { useEffect, useRef, useState } from "react";
import { animate } from "animejs";

// Built-in archival ink, cobalt & warm gold geometric artwork (no external asset needed)
const DEFAULT_ARCHIVE_ART =
  "data:image/svg+xml," +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 300" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#17181C"/>
      <stop offset="42%" stop-color="#1F3FB0"/>
      <stop offset="74%" stop-color="#192854"/>
      <stop offset="100%" stop-color="#8C3B2B"/>
    </linearGradient>
    <pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.1" fill="#F4F2ED" fill-opacity="0.22"/>
    </pattern>
  </defs>
  <rect width="800" height="300" fill="url(#g1)"/>
  <rect width="800" height="300" fill="url(#dots)"/>
  <circle cx="210" cy="140" r="130" fill="none" stroke="#7FA1FF" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="560" cy="160" r="170" fill="none" stroke="#F0C987" stroke-opacity="0.28" stroke-width="1.5"/>
  <path d="M0 220 Q 220 90, 440 190 T 800 120" fill="none" stroke="#F4F2ED" stroke-opacity="0.25" stroke-width="2"/>
</svg>
`);

// Renders a heading clipped to textured fill imagery with scroll and spotlight effects.
export default function MaskedHeading({
  text = "",
  mediaType = "image",
  src,
  poster,
  fillScale = 1.2,
  parallax = 24,
  reveal = "scale",
  trigger = "view",
  spotlight = true,
  spotlightRadius = 180,
  outline = false,
  as: Tag = "h1",
  className = "",
}) {
  const containerRef = useRef(null);
  const hasRevealed = useRef(false);
  const [pointer, setPointer] = useState({ x: 50, y: 50, active: false });

  const mediaSrc = src || DEFAULT_ARCHIVE_ART;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const runReveal = () => {
      if (hasRevealed.current) return;
      hasRevealed.current = true;
      if (prefersReducedMotion) return;

      if (reveal === "scale") {
        animate(el, {
          opacity: [0, 1],
          scale: [0.94, 1],
          duration: 780,
          ease: "outExpo",
        });
      } else {
        animate(el, {
          opacity: [0, 1],
          translateY: [22, 0],
          duration: 720,
          ease: "outExpo",
        });
      }
    };

    if (trigger === "mount" || typeof IntersectionObserver === "undefined") {
      runReveal();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          runReveal();
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reveal, trigger]);

  // Updates the radial spotlight position across the heading on cursor movement.
  const handleMouseMove = (e) => {
    if (!spotlight || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPointer({ x, y, active: true });
  };

  // Hides the radial spotlight effect when the cursor leaves the heading.
  const handleMouseLeave = () => {
    setPointer((prev) => ({ ...prev, active: false }));
  };

  const offsetX = pointer.active ? ((pointer.x - 50) / 50) * (parallax * 0.4) : 0;
  const offsetY = pointer.active ? ((pointer.y - 50) / 50) * (parallax * 0.25) : 0;

  return (
    <Tag
      ref={containerRef}
      className={`masked-heading ${outline ? "has-outline" : ""} ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        "--mh-bg": `url("${mediaSrc}")`,
        "--mh-scale": `${fillScale * 100}%`,
        "--mh-pos-x": `${50 + offsetX}%`,
        "--mh-pos-y": `${50 + offsetY}%`,
        "--mh-spot-x": `${pointer.x}%`,
        "--mh-spot-y": `${pointer.y}%`,
        "--mh-spot-r": `${spotlightRadius}px`,
        "--mh-spot-opacity": spotlight && pointer.active ? 1 : 0,
      }}
      data-media-type={mediaType}
      data-poster={poster || undefined}
    >
      <span className="masked-heading-fill">{text}</span>
      {spotlight && (
        <span className="masked-heading-spotlight" aria-hidden="true">
          {text}
        </span>
      )}
    </Tag>
  );
}
