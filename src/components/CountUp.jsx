import React, { useEffect, useRef, useState } from "react";

// ReactBits-inspired CountUp animated number counter
export default function CountUp({
  to = 0,
  from = 0,
  duration = 700,
  suffix = "",
  className = "",
}) {
  const [value, setValue] = useState(from);
  const rafRef = useRef(null);

  useEffect(() => {
    const target = Number(to) || 0;
    const startVal = Number(from) || 0;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || duration <= 0) {
      setValue(target);
      return;
    }

    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [to, from, duration]);

  return (
    <span className={className}>
      {value}
      {suffix}
    </span>
  );
}
