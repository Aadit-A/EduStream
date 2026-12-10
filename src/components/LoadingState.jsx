import React from "react";

// Renders an animated loading placeholder while archive data is fetched.
export default function LoadingState({ message = "Curating the archive..." }) {
  return (
    <div className="archive-loading-state" role="status" aria-live="polite">
      <div className="archive-loading-books" aria-hidden="true">
        <span className="archive-loading-bar" />
        <span className="archive-loading-bar" />
        <span className="archive-loading-bar" />
      </div>
      <p className="archive-loading-text">{message}</p>
    </div>
  );
}
