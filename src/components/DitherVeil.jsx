import React, { useEffect, useRef } from "react";

// Renders an interactive ordered-dither canvas overlay that reveals paper beneath the cursor.
export default function DitherVeil({
  pixelSize = 3,
  inkColor = "#17181C",
  paperColor = "#EDEBE6",
  revealRadius = 170,
  softness = 0.6,
  className = "",
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId;
    const bayer4 = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5],
    ];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;

      ctx.fillStyle = paperColor;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = inkColor;
      const step = Math.max(2, pixelSize);
      const { x: mx, y: my, active } = pointerRef.current;

      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          // Subtle archival architectural wave gradient
          const nx = x / w;
          const ny = y / h;
          let lum =
            0.22 +
            0.16 * Math.sin(nx * 5.2 + ny * 2.4) +
            0.1 * Math.cos(nx * 11 - ny * 4);

          if (active) {
            const dist = Math.hypot(x - mx, y - my);
            if (dist < revealRadius) {
              const t = 1 - dist / revealRadius;
              lum += Math.pow(t, Math.max(0.5, 2 - softness)) * 0.45;
            }
          }

          const threshold = (bayer4[(y / step) & 3][(x / step) & 3] + 0.5) / 16;
          if (lum > threshold + 0.35) {
            ctx.globalAlpha = 0.18;
            ctx.fillRect(x, y, step - 0.5, step - 0.5);
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    resize();
    draw();

    const handleResize = () => {
      resize();
      draw();
    };
    const handleMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
      cancelAnimationFrame(animId);
      animId = requestAnimationFrame(draw);
    };
    const handleLeave = () => {
      pointerRef.current = { x: -9999, y: -9999, active: false };
      cancelAnimationFrame(animId);
      animId = requestAnimationFrame(draw);
    };

    window.addEventListener("resize", handleResize);
    canvas.addEventListener("mousemove", handleMove);
    canvas.addEventListener("mouseleave", handleLeave);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      canvas.removeEventListener("mousemove", handleMove);
      canvas.removeEventListener("mouseleave", handleLeave);
    };
  }, [pixelSize, inkColor, paperColor, revealRadius, softness]);

  return (
    <canvas
      ref={canvasRef}
      className={`dither-veil-canvas ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
