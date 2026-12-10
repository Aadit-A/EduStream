import React from "react";

// Curated editorial palettes — restrained, tactile, and high-contrast
const EDITORIAL_PALETTES = [
  {
    bg: "#F4F2ED",
    ink: "#17181C",
    muted: "#77736B",
    accent: "#1F3FB0",
    motifOpacity: 0.18,
    spineBg: "#E6E2D8",
  },
  {
    bg: "#192854",
    ink: "#F4F2ED",
    muted: "#B8C4E0",
    accent: "#7FA1FF",
    motifOpacity: 0.24,
    spineBg: "#121E40",
  },
  {
    bg: "#23332D",
    ink: "#F0EDE4",
    muted: "#A9B8B1",
    accent: "#D4B475",
    motifOpacity: 0.22,
    spineBg: "#192621",
  },
  {
    bg: "#EAE4D8",
    ink: "#17181C",
    muted: "#6B655B",
    accent: "#9B3A26",
    motifOpacity: 0.2,
    spineBg: "#DDD5C5",
  },
  {
    bg: "#1F2127",
    ink: "#EDEBE6",
    muted: "#9C9890",
    accent: "#4D73FF",
    motifOpacity: 0.22,
    spineBg: "#15171B",
  },
  {
    bg: "#7A3022",
    ink: "#F6F2EA",
    muted: "#DFC5BE",
    accent: "#F0C987",
    motifOpacity: 0.2,
    spineBg: "#5E2318",
  },
];

// Deterministic FNV-1a string hash
function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Map category string to a visual motif family
function getMotifFamily(category = "") {
  const normalized = category.toLowerCase();
  if (
    normalized.includes("computer") ||
    normalized.includes("program") ||
    normalized.includes("software") ||
    normalized.includes("ai") ||
    normalized.includes("web")
  ) {
    return "computing";
  }
  if (
    normalized.includes("physics") ||
    normalized.includes("science") ||
    normalized.includes("chem") ||
    normalized.includes("bio")
  ) {
    return "science";
  }
  if (
    normalized.includes("math") ||
    normalized.includes("data") ||
    normalized.includes("econ") ||
    normalized.includes("stat")
  ) {
    return "mathematics";
  }
  return "humanities";
}

// Deterministic visual identity (palette, dimensions, motif) shared by spine & cover
export function getCourseVisuals(title = "Untitled Course", category = "General") {
  const seed = `${title.trim().toLowerCase()}::${category.trim().toLowerCase()}`;
  const hash = hashString(seed);
  const palette = EDITORIAL_PALETTES[hash % EDITORIAL_PALETTES.length];
  const family = getMotifFamily(category);

  // Realistic book height & spine thickness variations
  const heights = [238, 254, 266, 246, 274, 260];
  const widths = [46, 52, 58, 48, 54, 50];
  const height = heights[hash % heights.length];
  const spineWidth = widths[(hash >> 3) % widths.length];

  return { hash, palette, family, height, spineWidth };
}

// Generates deterministic geometric SVG cover artwork based on course category and hash.
function renderMotifSVG(family, hash, palette) {
  const variant = hash % 3;
  const stroke = palette.accent;
  const ink = palette.ink;

  if (family === "computing") {
    if (variant === 0) {
      // Modular architectural grid & nodes
      return (
        <g opacity={palette.motifOpacity + 0.12}>
          <rect x="24" y="24" width="152" height="152" fill="none" stroke={ink} strokeWidth="0.75" />
          <line x1="24" y1="75" x2="176" y2="75" stroke={ink} strokeWidth="0.6" />
          <line x1="24" y1="125" x2="176" y2="125" stroke={ink} strokeWidth="0.6" />
          <line x1="75" y1="24" x2="75" y2="176" stroke={ink} strokeWidth="0.6" />
          <line x1="125" y1="24" x2="125" y2="176" stroke={ink} strokeWidth="0.6" />
          <circle cx="75" cy="75" r="16" fill="none" stroke={stroke} strokeWidth="1.5" />
          <circle cx="125" cy="125" r="24" fill="none" stroke={stroke} strokeWidth="1.5" />
          <circle cx="75" cy="75" r="3.5" fill={stroke} />
          <circle cx="125" cy="125" r="3.5" fill={stroke} />
          <line x1="75" y1="75" x2="125" y2="125" stroke={stroke} strokeWidth="1.2" />
        </g>
      );
    }
    if (variant === 1) {
      // Concentric algorithmic arcs
      return (
        <g opacity={palette.motifOpacity + 0.14}>
          <circle cx="100" cy="100" r="68" fill="none" stroke={ink} strokeWidth="0.75" strokeDasharray="3 4" />
          <circle cx="100" cy="100" r="48" fill="none" stroke={stroke} strokeWidth="1.4" />
          <circle cx="100" cy="100" r="28" fill="none" stroke={ink} strokeWidth="0.9" />
          <rect x="88" y="88" width="24" height="24" fill="none" stroke={stroke} strokeWidth="1.2" />
          <line x1="20" y1="100" x2="180" y2="100" stroke={ink} strokeWidth="0.5" />
          <line x1="100" y1="20" x2="100" y2="180" stroke={ink} strokeWidth="0.5" />
        </g>
      );
    }
    return (
      <g opacity={palette.motifOpacity + 0.12}>
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3].map((col) => {
            const filled = ((hash >> (row * 4 + col)) & 1) === 1;
            return (
              <rect
                key={`${row}-${col}`}
                x={32 + col * 36}
                y={32 + row * 36}
                width="28"
                height="28"
                fill={filled ? stroke : "none"}
                fillOpacity={filled ? 0.22 : 0}
                stroke={filled ? stroke : ink}
                strokeWidth="0.9"
              />
            );
          })
        )}
      </g>
    );
  }

  if (family === "science") {
    if (variant === 0) {
      // Orbital ellipses & nucleus
      return (
        <g opacity={palette.motifOpacity + 0.16}>
          <ellipse cx="100" cy="100" rx="70" ry="26" transform="rotate(-28 100 100)" fill="none" stroke={stroke} strokeWidth="1.25" />
          <ellipse cx="100" cy="100" rx="70" ry="26" transform="rotate(28 100 100)" fill="none" stroke={ink} strokeWidth="0.9" />
          <ellipse cx="100" cy="100" rx="70" ry="26" transform="rotate(90 100 100)" fill="none" stroke={ink} strokeWidth="0.7" strokeDasharray="2 3" />
          <circle cx="100" cy="100" r="8" fill={stroke} fillOpacity="0.85" />
          <circle cx="152" cy="72" r="3.5" fill={ink} />
        </g>
      );
    }
    if (variant === 1) {
      // Wave interference harmonics
      return (
        <g opacity={palette.motifOpacity + 0.15}>
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M 16 ${64 + i * 18} Q 58 ${44 + i * 18}, 100 ${64 + i * 18} T 184 ${64 + i * 18}`}
              fill="none"
              stroke={i === 2 ? stroke : ink}
              strokeWidth={i === 2 ? "1.6" : "0.8"}
            />
          ))}
        </g>
      );
    }
    return (
      <g opacity={palette.motifOpacity + 0.14}>
        <polygon points="100,26 168,148 32,148" fill="none" stroke={stroke} strokeWidth="1.4" />
        <polygon points="100,52 146,134 54,134" fill="none" stroke={ink} strokeWidth="0.8" />
        <line x1="20" y1="96" x2="100" y2="86" stroke={ink} strokeWidth="1" />
        <line x1="100" y1="86" x2="180" y2="112" stroke={stroke} strokeWidth="1.2" />
      </g>
    );
  }

  if (family === "mathematics") {
    if (variant === 0) {
      // Golden ratio & geometric proportion
      return (
        <g opacity={palette.motifOpacity + 0.14}>
          <rect x="28" y="36" width="144" height="128" fill="none" stroke={ink} strokeWidth="0.9" />
          <line x1="117" y1="36" x2="117" y2="164" stroke={ink} strokeWidth="0.8" />
          <line x1="117" y1="100" x2="172" y2="100" stroke={ink} strokeWidth="0.8" />
          <path d="M 28 164 A 89 89 0 0 1 117 75" fill="none" stroke={stroke} strokeWidth="1.6" />
          <circle cx="117" cy="100" r="32" fill="none" stroke={stroke} strokeWidth="1" strokeDasharray="3 3" />
        </g>
      );
    }
    return (
      <g opacity={palette.motifOpacity + 0.14}>
        <line x1="24" y1="156" x2="176" y2="156" stroke={ink} strokeWidth="1" />
        <line x1="36" y1="28" x2="36" y2="168" stroke={ink} strokeWidth="1" />
        <path d="M 36 144 C 72 142, 92 48, 168 42" fill="none" stroke={stroke} strokeWidth="1.8" />
        <circle cx="96" cy="94" r="4" fill={stroke} />
        <line x1="96" y1="94" x2="96" y2="156" stroke={ink} strokeWidth="0.6" strokeDasharray="2 3" />
      </g>
    );
  }

  // Humanities / General archival framing
  if (variant === 0) {
    return (
      <g opacity={palette.motifOpacity + 0.14}>
        <path d="M 46 164 L 46 84 A 54 54 0 0 1 154 84 L 154 164 Z" fill="none" stroke={stroke} strokeWidth="1.4" />
        <path d="M 60 164 L 60 88 A 40 40 0 0 1 140 88 L 140 164" fill="none" stroke={ink} strokeWidth="0.8" />
        <line x1="34" y1="164" x2="166" y2="164" stroke={ink} strokeWidth="1" />
      </g>
    );
  }
  return (
    <g opacity={palette.motifOpacity + 0.14}>
      <circle cx="100" cy="100" r="62" fill="none" stroke={ink} strokeWidth="0.8" />
      <ellipse cx="100" cy="100" rx="30" ry="62" fill="none" stroke={stroke} strokeWidth="1.1" />
      <line x1="38" y1="100" x2="162" y2="100" stroke={ink} strokeWidth="0.8" />
      <line x1="46" y1="70" x2="154" y2="70" stroke={ink} strokeWidth="0.6" />
      <line x1="46" y1="130" x2="154" y2="130" stroke={ink} strokeWidth="0.6" />
    </g>
  );
}

// Renders a styled editorial book cover for a course.
export default function CourseCover({
  title = "Untitled Course",
  category = "General",
  editionNumber,
  className = "",
}) {
  const { hash, palette, family } = getCourseVisuals(title, category);
  const volLabel = editionNumber ? `VOL. ${String(editionNumber).padStart(2, "0")}` : "ED.";

  return (
    <div
      className={`archive-cover ${className}`}
      style={{
        backgroundColor: palette.bg,
        color: palette.ink,
        "--cover-accent": palette.accent,
        "--cover-muted": palette.muted,
        "--cover-spine": palette.spineBg,
      }}
    >
      {/* Subtle archival border & header metadata */}
      <div className="archive-cover-inner">
        <div className="archive-cover-top">
          <span className="archive-cover-category">{category}</span>
          <span className="archive-cover-vol">{volLabel}</span>
        </div>

        <div className="archive-cover-art" aria-hidden="true">
          <svg viewBox="0 0 200 200" className="archive-cover-svg">
            {renderMotifSVG(family, hash, palette)}
          </svg>
        </div>

        <div className="archive-cover-footer">
          <div className="archive-cover-rule" />
          <h3 className="archive-cover-title">{title}</h3>
          <span className="archive-cover-imprint">LearnFlow Press</span>
        </div>
      </div>
    </div>
  );
}
