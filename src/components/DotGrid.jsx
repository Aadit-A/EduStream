import React, { useEffect, useRef } from "react";

// ReactBits / Watermelon-inspired live pulsating DotGrid with click shockwaves
// and cursor constellation glow, tuned for LearnFlow's warm archive palette.
export default function DotGrid({
  dotSize = 1.9,
  gap = 30,
  baseColor = "rgba(23, 24, 28, 0.16)",
  activeColor = "#1F3FB0",
  accentGlowColor = "#4F6FFF",
  proximity = 185,
  shockRadius = 125,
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
  const ripplesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId;
    let width = 0;
    let height = 0;
    let startTime = performance.now();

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

    const draw = (now = performance.now()) => {
      ctx.clearRect(0, 0, width, height);
      const elapsed = (now - startTime) * 0.001;
      const ptr = pointerRef.current;

      if (ptr.active) {
        if (ptr.smoothX < -5000) {
          ptr.smoothX = ptr.x;
          ptr.smoothY = ptr.y;
        } else {
          ptr.smoothX += (ptr.x - ptr.smoothX) * 0.18;
          ptr.smoothY += (ptr.y - ptr.smoothY) * 0.18;
        }
      }

      // Prune finished click shockwaves
      const activeRipples = ripplesRef.current.filter(
        (rp) => now - rp.born < 1400
      );
      ripplesRef.current = activeRipples;

      const cols = Math.ceil(width / gap) + 1;
      const rows = Math.ceil(height / gap) + 1;
      const centerX = width * 0.5;
      const centerY = height * 0.38;

      const litNodes = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * gap;
          const by = r * gap;
          let drawX = bx;
          let drawY = by;

          // Continuous ambient breathing wave radiating from upper-center + diagonal sweep
          let radius = dotSize;
          let alpha = 1;
          let useAccent = false;
          let pulseLevel = 0;

          if (!prefersReduced) {
            const dCenter = Math.hypot(bx - centerX, by - centerY);
            const radialWave = Math.sin(dCenter * 0.014 - elapsed * 2.2);
            const diagWave = Math.cos((bx + by) * 0.008 - elapsed * 1.35);
            const wave = Math.max(0, radialWave * 0.65 + diagWave * 0.35);
            if (wave > 0.25) {
              pulseLevel = (wave - 0.25) / 0.75;
              radius += pulseLevel * 1.45;
            }
          }

          // Click shockwave ring
          for (let k = 0; k < activeRipples.length; k++) {
            const rp = activeRipples[k];
            const age = (now - rp.born) / 1400;
            const ringR = age * 420;
            const distToRp = Math.hypot(bx - rp.x, by - rp.y);
            const ringBand = Math.abs(distToRp - ringR);
            if (ringBand < 48) {
              const strength = (1 - ringBand / 48) * (1 - age);
              radius += strength * 3.1;
              pulseLevel = Math.max(pulseLevel, strength);
              useAccent = true;
              if (distToRp > 1) {
                drawX += ((bx - rp.x) / distToRp) * strength * 7;
                drawY += ((by - rp.y) / distToRp) * strength * 7;
              }
            }
          }

          // Cursor proximity spotlight + repulsion push
          if (ptr.active && !prefersReduced) {
            const dx = bx - ptr.smoothX;
            const dy = by - ptr.smoothY;
            const dist = Math.hypot(dx, dy);

            if (dist < proximity) {
              const t = 1 - dist / proximity;
              const smoothT = t * t * (3 - 2 * t);
              radius += smoothT * 2.8;
              pulseLevel = Math.max(pulseLevel, smoothT);
              useAccent = true;
              if (dist < shockRadius && dist > 0.1) {
                const push = (1 - dist / shockRadius) * 8;
                drawX += (dx / dist) * push;
                drawY += (dy / dist) * push;
              }
              if (dist < proximity * 0.55) {
                litNodes.push({ x: drawX, y: drawY, t: smoothT });
              }
            }
          }

          if (useAccent) {
            ctx.globalAlpha = 0.28 + pulseLevel * 0.68;
            ctx.fillStyle = pulseLevel > 0.62 ? accentGlowColor : activeColor;
          } else if (pulseLevel > 0.18) {
            ctx.globalAlpha = 0.18 + pulseLevel * 0.34;
            ctx.fillStyle = activeColor;
          } else {
            ctx.globalAlpha = 1;
            ctx.fillStyle = baseColor;
          }

          ctx.beginPath();
          ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Subtle constellation hairlines around active pointer
      if (litNodes.length > 1 && litNodes.length < 36) {
        ctx.lineWidth = 0.8;
        for (let i = 0; i < litNodes.length; i++) {
          const a = litNodes[i];
          for (let j = i + 1; j < litNodes.length; j++) {
            const b = litNodes[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d <= gap * 1.55) {
              ctx.strokeStyle = activeColor;
              ctx.globalAlpha = Math.min(a.t, b.t) * 0.24;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      // Soft pulsing ambient radial aura at cursor
      if (ptr.active && !prefersReduced) {
        const aura = ctx.createRadialGradient(
          ptr.smoothX,
          ptr.smoothY,
          0,
          ptr.smoothX,
          ptr.smoothY,
          proximity * 0.9
        );
        aura.addColorStop(0, "rgba(31, 63, 176, 0.08)");
        aura.addColorStop(1, "rgba(31, 63, 176, 0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(ptr.smoothX, ptr.smoothY, proximity * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    if (prefersReduced) {
      draw(performance.now());
    } else {
      rafId = requestAnimationFrame(draw);
    }

    const onResize = () => {
      resize();
      if (prefersReduced) draw(performance.now());
    };
    const onMove = (e) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };
    const onClick = (e) => {
      if (prefersReduced) return;
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        born: performance.now(),
      });
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);
    window.addEventListener("click", onClick, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("click", onClick);
    };
  }, [dotSize, gap, baseColor, activeColor, accentGlowColor, proximity, shockRadius]);

  return (
    <canvas
      ref={canvasRef}
      className={`rb-dotgrid-canvas ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
