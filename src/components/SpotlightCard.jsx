import React, { useEffect, useRef, useState } from "react";

// Renders a card container with a proximity-activated pointer spotlight and border glow.
export default function SpotlightCard({
  children,
  theme = "light",
  spotlightColor = "#1F3FB0",
  intensity = 0.12,
  spotlightSize = 240,
  softness = 0.7,
  shape = "circle",
  borderGlow = 0.55,
  proximity = 90,
  smoothing = 0.25,
  flare = true,
  className = "",
  as: Tag = "article",
  ...rest
}) {
  const cardRef = useRef(null);
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const handleMove = (e) => {
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nearX = Math.max(rect.left, Math.min(e.clientX, rect.right));
      const nearY = Math.max(rect.top, Math.min(e.clientY, rect.bottom));
      const dist = Math.hypot(e.clientX - nearX, e.clientY - nearY);

      if (dist <= proximity) {
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setSpot({ x, y, active: true });
      } else {
        setSpot((prev) => (prev.active ? { ...prev, active: false } : prev));
      }
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, [proximity]);

  const fadeStop = Math.min(95, Math.max(40, Math.round(softness * 100)));

  return (
    <Tag
      ref={cardRef}
      className={`spotlight-card spotlight-theme-${theme} ${flare ? "has-flare" : ""} ${className}`.trim()}
      style={{
        "--sp-x": `${spot.x}%`,
        "--sp-y": `${spot.y}%`,
        "--sp-size": `${spotlightSize}px`,
        "--sp-color": spotlightColor,
        "--sp-intensity": spot.active ? intensity : 0,
        "--sp-border-glow": spot.active ? borderGlow : 0,
        "--sp-fade": `${fadeStop}%`,
        "--sp-smooth": `${smoothing}s`,
        "--sp-shape": shape === "ellipse" ? "ellipse" : "circle",
      }}
      {...rest}
    >
      <div className="spotlight-card-glow" aria-hidden="true" />
      <div className="spotlight-card-border" aria-hidden="true" />
      <div className="spotlight-card-inner">{children}</div>
    </Tag>
  );
}
