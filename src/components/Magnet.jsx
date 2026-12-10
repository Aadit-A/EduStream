import React, { useRef, useState } from "react";

// ReactBits-inspired Magnet subtle cursor pull wrapper
export default function Magnet({
  children,
  padding = 40,
  magnetStrength = 0.22,
  disabled = false,
  className = "",
}) {
  const ref = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // Pulls the child element smoothly toward the cursor within the configured padding.
  const handleMouseMove = (e) => {
    if (disabled || !ref.current) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;

    if (Math.abs(dx) < rect.width / 2 + padding && Math.abs(dy) < rect.height / 2 + padding) {
      setOffset({ x: dx * magnetStrength, y: dy * magnetStrength });
    }
  };

  // Resets the magnetic element offset when the cursor leaves.
  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  return (
    <span
      ref={ref}
      className={`rb-magnet ${className}`.trim()}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        display: "inline-flex",
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: offset.x === 0 && offset.y === 0 ? "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)" : "transform 0.08s linear",
      }}
    >
      {children}
    </span>
  );
}
