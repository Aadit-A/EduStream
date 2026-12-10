import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../api/api.js";

// Formats remaining quiz seconds into a zero-padded MM:SS timer string.
function formatTimer(totalSeconds) {
  const mins = Math.floor(Math.max(0, totalSeconds) / 60);
  const secs = Math.max(0, totalSeconds) % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Renders the dedicated timed MCQ quiz runner with countdown timer and explanations.
export default function QuizAttempt() {
  const { quizId } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const answersRef = useRef({});
  answersRef.current = answers;

  useEffect(() => {
    async function loadQuiz() {
      setLoading(true);
      setError("");
      const data = await apiGet(`/quizzes/${encodeURIComponent(quizId || "")}`);
      if (!data || !data.id) {
        setError(data?.message || "Unable to load this quiz.");
        setQuiz(null);
      } else {
        setQuiz(data);
        setSecondsLeft((data.timeLimitMinutes || 10) * 60);
      }
      setLoading(false);
    }
    loadQuiz();
  }, [quizId]);

  const handleSubmit = useCallback(
    async (isAutoTimeout = false) => {
      if (!quiz || submitting || result) return;
      const currentAnswers = answersRef.current;
      const answersArr = (quiz.questions || []).map((_, idx) =>
        currentAnswers[idx] !== undefined ? currentAnswers[idx] : -1
      );

      setSubmitting(true);
      const res = await apiPost(`/quizzes/${encodeURIComponent(quiz.id)}/attempt`, {
        answers: answersArr,
      });
      setSubmitting(false);

      if (res && Array.isArray(res.results)) {
        setResult({ ...res, autoSubmitted: isAutoTimeout });
      } else {
        setError(res?.message || "Failed to submit quiz.");
      }
    },
    [quiz, submitting, result]
  );

  // Countdown timer
  useEffect(() => {
    if (loading || !quiz || result || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      handleSubmit(true);
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, quiz, result, secondsLeft, handleSubmit]);

  // Confirms leaving an in-progress quiz and returns to the course page.
  const handleQuit = () => {
    if (!result && !window.confirm("Are you sure you want to quit this quiz? Your current answers will not be submitted.")) {
      return;
    }
    if (quiz?.courseId) {
      navigate(`/course-details?id=${encodeURIComponent(quiz.courseId)}`);
    } else {
      navigate("/courses");
    }
  };

  // Resets submitted quiz answers and restarts the countdown timer for a retake.
  const handleRetake = () => {
    setResult(null);
    setAnswers({});
    setSecondsLeft((quiz?.timeLimitMinutes || 10) * 60);
  };

  if (loading) {
    return (
      <div className="quiz-fullscreen-shell">
        <div className="quiz-fullscreen-container">
          <p className="placeholder-text">Loading quiz...</p>
        </div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="quiz-fullscreen-shell">
        <div className="quiz-fullscreen-container">
          <div className="panel-card">
            <p className="eyebrow">Quiz Unavailable</p>
            <h1>Unable to Start Quiz</h1>
            <p>{error || "Quiz not found."}</p>
            <button type="button" className="button" onClick={() => navigate(-1)}>
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLowTime = secondsLeft !== null && secondsLeft <= 60;

  return (
    <div className="quiz-fullscreen-shell">
      <header className="quiz-fullscreen-topbar">
        <div>
          <p className="eyebrow" style={{ marginBottom: "0.15rem" }}>
            {quiz.courseTitle || "Course Quiz"} · {quiz.moduleTitle || "Module 1"}
          </p>
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>{quiz.title}</h1>
        </div>

        <div className="quiz-topbar-controls">
          {!result && secondsLeft !== null && (
            <div
              className={`quiz-timer-pill ${isLowTime ? "is-low" : ""}`}
              aria-live="polite"
              aria-label="Time remaining"
            >
              Time Left: <strong>{formatTimer(secondsLeft)}</strong>
            </div>
          )}

          <button type="button" className="button danger-btn" onClick={handleQuit}>
            {result ? "Back to Course" : "Quit Quiz"}
          </button>
        </div>
      </header>

      <main className="quiz-fullscreen-container">
        {result ? (
          <section className="panel-card">
            <div className="section-header-row" style={{ marginBottom: "1.25rem" }}>
              <div>
                <p className="eyebrow">
                  {result.autoSubmitted ? "Time Expired · Auto-Submitted" : "Quiz Completed"}
                </p>
                <h2 style={{ margin: 0 }}>
                  Score: {result.score} / {result.totalQuestions} ({result.percentage}%)
                </h2>
              </div>
              <div className="actions" style={{ marginTop: 0 }}>
                <button type="button" className="button secondary" onClick={handleRetake}>
                  Retake Quiz
                </button>
                <button type="button" className="button" onClick={handleQuit}>
                  Back to Course
                </button>
              </div>
            </div>

            <div className="quiz-results-list">
              {result.results.map((r) => (
                <div
                  key={r.questionIndex}
                  className={`quiz-review-item ${r.isCorrect ? "is-correct" : "is-wrong"}`}
                >
                  <p className="quiz-question-prompt">
                    <strong>
                      Q{r.questionIndex + 1}. {r.prompt}
                    </strong>{" "}
                    <span className={`badge ${r.isCorrect ? "badge-published" : "badge-draft"}`}>
                      {r.isCorrect ? "Correct ✓" : "Incorrect ✕"}
                    </span>
                  </p>
                  <p className="quiz-review-line">
                    Your Answer:{" "}
                    <strong>
                      {r.selectedIndex >= 0 && r.options[r.selectedIndex]
                        ? r.options[r.selectedIndex]
                        : "No answer selected"}
                    </strong>
                  </p>
                  {!r.isCorrect && (
                    <p className="quiz-review-line quiz-correct-answer">
                      Correct Answer: <strong>{r.options[r.correctIndex]}</strong>
                    </p>
                  )}
                  {r.explanation && (
                    <p className="quiz-explanation-box">
                      <strong>Explanation:</strong> {r.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="panel-card">
            <p className="placeholder-text" style={{ marginTop: 0, marginBottom: "1.25rem" }}>
              Answer all {quiz.questions?.length || 0} questions below before the timer runs out.
            </p>

            {(quiz.questions || []).map((q, qIdx) => (
              <div key={qIdx} className="quiz-question-block">
                <p className="quiz-question-prompt">
                  <strong>
                    Q{qIdx + 1}. {q.prompt}
                  </strong>
                </p>
                <div className="quiz-options-list">
                  {(q.options || []).map((opt, optIdx) => (
                    <label key={optIdx} className="quiz-option-label">
                      <input
                        type="radio"
                        name={`quiz-q-${qIdx}`}
                        checked={answers[qIdx] === optIdx}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                        }
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
              >
                {submitting ? "Submitting..." : "Submit Quiz"}
              </button>
              <button type="button" className="button secondary" onClick={handleQuit}>
                Quit Quiz
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
