import React, { useEffect, useRef } from "react";
import { animate, stagger } from "animejs";

// ReactBits-inspired BlurText word-by-word editorial reveal
export default function BlurText({
  text = "",
  as: Tag = "h1",
  delay = 45,
  className = "",
  style,
  id,
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const words = el.querySelectorAll(".rb-blur-word");
    if (!words.length) return;

    animate(words, {
      opacity: [0, 1],
      translateY: [10, 0],
      filter: ["blur(8px)", "blur(0px)"],
      duration: 580,
      delay: stagger(delay),
      ease: "outCubic",
    });
  }, [text, delay]);

  const words = String(text || "").split(/\s+/).filter(Boolean);

  return (
    <Tag ref={containerRef} id={id} className={`rb-blur-text ${className}`.trim()} style={style}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="rb-blur-word">
          {word}
          {idx < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}
