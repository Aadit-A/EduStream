import React from "react";

// Renders an archive-themed empty state placeholder card.
export default function EmptyState({
  title = "Your library awaits.",
  message = "New courses will appear here as instructors publish them.",
  variant = "shelf",
}) {
  return (
    <div className={`archive-empty-state archive-empty-${variant}`} role="status">
      <div className="archive-empty-mark" aria-hidden="true">
        <svg viewBox="0 0 64 48" width="56" height="42" fill="none">
          <rect x="6" y="8" width="12" height="32" stroke="currentColor" strokeWidth="1.2" />
          <rect x="22" y="4" width="14" height="36" stroke="currentColor" strokeWidth="1.2" />
          <rect x="40" y="10" width="12" height="30" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
          <line x1="2" y1="44" x2="62" y2="44" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </div>
      <h3 className="archive-empty-title">{title}</h3>
      <p className="archive-empty-message">{message}</p>
    </div>
  );
}
