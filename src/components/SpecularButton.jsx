import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

// Renders a dark button or link with a cursor-tracking specular border highlight.
export default function SpecularButton({
  children,
  to,
  type = "button",
  size = "md",
  radius = 6,
  tint = "#1F3FB0",
  tintOpacity = 0.08,
  textColor = "#F4F2ED",
  lineColor = "#8DA8FF",
  baseColor = "#17181C",
  intensity = 1,
  idleIntensity = 0.3,
  shineSize = 14,
  shineFade = 36,
  thickness = 1.2,
  glow = 0.7,
  followMouse = true,
  proximity = 220,
  onClick,
  className = "",
  disabled = false,
  ...rest
}) {
  const btnRef = useRef(null);
  const [coords, setCoords] = useState({ x: 50, y: 50, active: false });

  useEffect(() => {
    if (!followMouse || disabled) return;

    const handleMove = (e) => {
      const el = btnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);

      if (dist <= proximity + Math.max(rect.width, rect.height) / 2) {
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setCoords({ x, y, active: true });
      } else {
        setCoords((prev) => (prev.active ? { ...prev, active: false } : prev));
      }
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, [followMouse, proximity, disabled]);

  const styleVars = {
    "--sb-radius": `${radius}px`,
    "--sb-base": baseColor,
    "--sb-text": textColor,
    "--sb-line": lineColor,
    "--sb-tint": tint,
    "--sb-tint-opacity": tintOpacity,
    "--sb-thickness": `${thickness}px`,
    "--sb-shine-size": `${shineSize}%`,
    "--sb-shine-fade": `${shineFade}%`,
    "--sb-glow-opacity": coords.active ? intensity * glow : idleIntensity * glow,
    "--sb-mx": `${coords.x}%`,
    "--sb-my": `${coords.y}%`,
  };

  const classes = `specular-btn specular-btn-${size} ${className}`.trim();

  if (to) {
    return (
      <Link ref={btnRef} to={to} className={classes} style={styleVars} {...rest}>
        <span className="specular-btn-border" aria-hidden="true" />
        <span className="specular-btn-tint" aria-hidden="true" />
        <span className="specular-btn-content">{children}</span>
      </Link>
    );
  }

  return (
    <button
      ref={btnRef}
      type={type}
      className={classes}
      style={styleVars}
      onClick={onClick}
      disabled={disabled}
      {...rest}
    >
      <span className="specular-btn-border" aria-hidden="true" />
      <span className="specular-btn-tint" aria-hidden="true" />
      <span className="specular-btn-content">{children}</span>
    </button>
  );
}
