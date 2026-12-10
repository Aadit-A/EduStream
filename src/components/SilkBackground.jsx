import React, { useEffect, useRef } from "react";

// ReactBits / Watermelon-inspired Aurora + Silk dynamic canvas background
// with luminous radial light blooms and flowing ribbons in Cobalt & Ink.
export default function SilkBackground({
  speed = 1.15,
  baseColor = "#111626",
  silkColor = "#244BFF",
  highlightColor = "#7CA2FF",
  accentColor = "#38BDF8",
  className = "",
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId;
    let t = 0;

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;

      // Rich deep midnight base
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, baseColor);
      grad.addColorStop(0.55, "#151D36");
      grad.addColorStop(1, "#0B0F1B");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Orbiting luminous aurora orbs
      const orb1X = w * (0.28 + Math.sin(t * 0.7) * 0.16);
      const orb1Y = h * (0.32 + Math.cos(t * 0.55) * 0.18);
      const r1 = Math.max(w, h) * 0.55;
      const g1 = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, r1);
      g1.addColorStop(0, "rgba(36, 75, 255, 0.36)");
      g1.addColorStop(0.5, "rgba(36, 75, 255, 0.12)");
      g1.addColorStop(1, "rgba(17, 22, 38, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const orb2X = w * (0.76 + Math.cos(t * 0.62) * 0.14);
      const orb2Y = h * (0.66 + Math.sin(t * 0.8) * 0.16);
      const r2 = Math.max(w, h) * 0.48;
      const g2 = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, r2);
      g2.addColorStop(0, "rgba(56, 189, 248, 0.24)");
      g2.addColorStop(0.55, "rgba(124, 162, 255, 0.08)");
      g2.addColorStop(1, "rgba(17, 22, 38, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      // Layered flowing silk ribbons
      const ribbons = 8;
      for (let i = 0; i < ribbons; i++) {
        ctx.beginPath();
        const phase = t * speed + i * 0.72;
        const baseY = h * (0.14 + (i / ribbons) * 0.74);

        for (let x = 0; x <= w; x += 14) {
          const nx = x / w;
          const y =
            baseY +
            Math.sin(nx * 4.4 + phase) * 38 +
            Math.cos(nx * 2.6 - phase * 0.78) * 24;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const pulseAlpha = 0.14 + 0.08 * Math.sin(t * 1.6 + i);
        ctx.strokeStyle =
          i % 3 === 0 ? silkColor : i % 3 === 1 ? highlightColor : accentColor;
        ctx.globalAlpha = pulseAlpha;
        ctx.lineWidth = 30 - i * 2.2;
        ctx.stroke();
      }

      // Crisp specular highlight wave
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const nx = x / w;
        const y =
          h * 0.52 +
          Math.sin(nx * 5.2 + t * speed * 1.15) * 32 +
          Math.cos(nx * 2.1 - t * 0.6) * 16;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "#A9C4FF";
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const nextW = parent.clientWidth || 640;
      const nextH = parent.clientHeight || 420;
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      drawFrame();
    };

    const tick = () => {
      drawFrame();
      if (!prefersReduced) {
        t += 0.018;
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();
    if (!prefersReduced) {
      rafId = requestAnimationFrame(tick);
    }

    let ro;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      ro = new ResizeObserver(resize);
      ro.observe(canvas.parentElement);
    }

    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [speed, baseColor, silkColor, highlightColor, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      className={`rb-silk-canvas ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
