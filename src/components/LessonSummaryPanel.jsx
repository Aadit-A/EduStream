import React, { useState } from "react";
import { apiPost } from "../api/api.js";

// Renders the collapsible AI summary panel for a course lesson.
export default function LessonSummaryPanel({ lessonId }) {
  const [summary, setSummary] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Requests and displays an AI-generated summary for the current lesson.
  const handleGenerate = async () => {
    if (!lessonId || isLoading) return;
    setIsLoading(true);
    setMessage("");
    setSummary("");
    const result = await apiPost(`/ai/lessons/${encodeURIComponent(lessonId)}/summary`, {});
    setIsLoading(false);
    if (result?.summary) {
      setSummary(result.summary);
    } else {
      setMessage(result?.message || "Could not generate a summary. Please try again.");
    }
  };

  return (
    <section className="panel-card" style={{ marginTop: "1rem" }} aria-label="AI lesson summary">
      <div className="actions" style={{ justifyContent: "space-between", marginTop: 0 }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: "0.25rem" }}>Gemini AI</p>
          <h4 style={{ margin: 0 }}>Lecture summary</h4>
        </div>
        <button type="button" className="button secondary" onClick={handleGenerate} disabled={isLoading}>
          {isLoading ? "Generating…" : summary ? "Regenerate summary" : "Generate summary"}
        </button>
      </div>
      {message && <p role="alert" className="placeholder-text">{message}</p>}
      {summary && <p style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}>{summary}</p>}
    </section>
  );
}
