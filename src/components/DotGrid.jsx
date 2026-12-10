import React, { useEffect, useRef } from "react";

// Quiet architectural DotGrid inspired by ReactBits — renders a calm drafting
// dot matrix that responds subtly near the pointer and rests at zero idle CPU.
export default function DotGrid({
  dotSize = 1.4,
  gap = 32,
  baseColor = "rgba(23, 24, 28, 0.085)",
  activeColor = "#1F3FB0",
  proximity = 120,
  className = "",
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({
    x: -9999,
    y: -9999,
    smoothX: -9999,
    smoothY: -9999,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = null;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const ptr = pointerRef.current;
      let needsAnotherFrame = false;

      if (ptr.active && !prefersReduced) {
        if (ptr.smoothX < -5000) {
          ptr.smoothX = ptr.x;
          ptr.smoothY = ptr.y;
        } else {
          const dx = ptr.x - ptr.smoothX;
          const dy = ptr.y - ptr.smoothY;
          ptr.smoothX += dx * 0.22;
          ptr.smoothY += dy * 0.22;
          if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
            needsAnotherFrame = true;
          }
        }
      }

      const cols = Math.ceil(width / gap) + 1;
      const rows = Math.ceil(height / gap) + 1;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * gap;
          const by = r * gap;
          let radius = dotSize;
          let isNear = false;
          let strength = 0;

          if (ptr.active && !prefersReduced) {
            const dist = Math.hypot(bx - ptr.smoothX, by - ptr.smoothY);
            if (dist < proximity) {
              const t = 1 - dist / proximity;
              strength = t * t * (3 - 2 * t);
              radius = dotSize + strength * 1.1;
              isNear = true;
            }
          }

          if (isNear) {
            ctx.globalAlpha = 0.14 + strength * 0.24;
            ctx.fillStyle = activeColor;
          } else {
            ctx.globalAlpha = 1;
            ctx.fillStyle = baseColor;
          }

          ctx.beginPath();
          ctx.arc(bx, by, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;

      if (needsAnotherFrame) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = null;
      }
    };

    const scheduleDraw = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    draw();

    const onResize = () => {
      resize();
      draw();
    };

    const onMove = (e) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
      if (!prefersReduced) scheduleDraw();
    };

    const onLeave = () => {
      pointerRef.current.active = false;
      pointerRef.current.smoothX = -9999;
      pointerRef.current.smoothY = -9999;
      scheduleDraw();
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, [dotSize, gap, baseColor, activeColor, proximity]);

  return (
    <canvas
      ref={canvasRef}
      className={`rb-dotgrid-canvas ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
