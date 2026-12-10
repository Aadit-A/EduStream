import React, { useEffect, useRef, useState } from "react";
import { animate } from "animejs";

// Renders an interactive holographic 3D tilt membership card for the profile header.
export default function ProfileCard({
  name = "Learner",
  title = "Student",
  handle = "",
  status = "Verified",
  contactText = "Certificates",
  avatarUrl,
  holo = 0.65,
  glare = 0.45,
  tiltStrength = 10,
  parallax = 6,
  radius = 8,
  enableTilt = true,
  intro = true,
  showUserInfo = true,
  enableMobileTilt = false,
  theme = "dark",
  onContactClick,
  className = "",
}) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  useEffect(() => {
    if (!intro || !cardRef.current) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    animate(cardRef.current, {
      opacity: [0, 1],
      translateY: [18, 0],
      duration: 700,
      ease: "outExpo",
    });
  }, [intro]);

  // Updates 3D tilt and glare coordinates based on pointer position over the card.
  const handlePointerMove = (e) => {
    if (!enableTilt || !cardRef.current) return;
    if (!enableMobileTilt && window.innerWidth <= 768) return;

    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 2 * tiltStrength;
    const rx = -(py - 0.5) * 2 * tiltStrength;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100, active: true });
  };

  // Resets the profile card tilt and glare back to rest.
  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const initials = String(name || "L")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <div
      ref={cardRef}
      className={`profile-holo-card profile-holo-${theme} ${className}`.trim()}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      style={{
        borderRadius: `${radius}px`,
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        "--pc-gx": `${tilt.gx}%`,
        "--pc-gy": `${tilt.gy}%`,
        "--pc-holo": tilt.active ? holo : holo * 0.25,
        "--pc-glare": tilt.active ? glare : 0,
        "--pc-px": `${(tilt.gx - 50) * (parallax / 50)}px`,
        "--pc-py": `${(tilt.gy - 50) * (parallax / 50)}px`,
      }}
    >
      <div className="profile-holo-sheen" aria-hidden="true" />
      <div className="profile-holo-glare" aria-hidden="true" />

      <div className="profile-holo-content">
        <div className="profile-holo-top">
          <span className="profile-holo-brand">LEARNFLOW ARCHIVE PASS</span>
          <span className="profile-holo-status">
            <span className="profile-holo-dot" aria-hidden="true" />
            {status}
          </span>
        </div>

        <div className="profile-holo-identity">
          <div className="profile-holo-avatar">
            {avatarUrl ? <img src={avatarUrl} alt={name} /> : <span>{initials}</span>}
          </div>
          <div>
            <h2 className="profile-holo-name">{name}</h2>
            <p className="profile-holo-title">{title}</p>
          </div>
        </div>

        {showUserInfo && (
          <div className="profile-holo-footer">
            <span className="profile-holo-handle">{handle}</span>
            {onContactClick && (
              <button
                type="button"
                className="profile-holo-action"
                onClick={onContactClick}
              >
                {contactText}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
