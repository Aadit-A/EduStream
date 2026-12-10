import React, { useEffect, useState } from "react";
import { apiPost } from "../api/api.js";

// Renders an interactive AI-generated practice MCQ quiz panel for students.
export default function StudentPracticeQuiz({ courseId, lessons }) {
  const [lessonId, setLessonId] = useState(lessons[0]?.id || "");
  const [questionCount, setQuestionCount] = useState(5);
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    setLessonId(lessons[0]?.id || "");
    setQuiz(null);
    setAnswers({});
    setSubmitted(false);
    setMessage("");
  }, [courseId, lessons]);

  // Fetches AI-generated practice questions for the chosen lesson.
  const handleGenerate = async () => {
    if (!lessonId || isGenerating) return;
    setIsGenerating(true);
    setMessage("");
    setQuiz(null);
    setAnswers({});
    setSubmitted(false);

    const result = await apiPost(
      "/student-ai-quizzes/lessons/" + encodeURIComponent(lessonId) + "/generate",
      { questionCount: Number(questionCount) }
    );
    setIsGenerating(false);

    if (Array.isArray(result?.questions) && result.questions.length) {
      setQuiz(result);
    } else {
      setMessage(result?.message || "Could not generate a practice quiz. Please try again.");
    }
  };

  const score = quiz
    ? quiz.questions.reduce((total, question, index) => (
        total + (answers[index] === question.correctIndex ? 1 : 0)
      ), 0)
    : 0;
  const allAnswered = Boolean(quiz) && quiz.questions.every((_, index) => answers[index] !== undefined);

  return (
    <section className="panel-card" style={{ marginTop: "1.5rem" }} aria-labelledby="studentAiQuizHeading">
      <p className="eyebrow">Gemini AI · Personal practice</p>
      <h2 id="studentAiQuizHeading" style={{ marginTop: 0 }}>Create a practice quiz</h2>
      <p className="placeholder-text">
        Generate questions from an enrolled course lesson. This private practice quiz is not added to the course.
      </p>

      <div className="field-group">
        <label htmlFor="studentAiQuizLesson">Lesson</label>
        <select
          id="studentAiQuizLesson"
          value={lessonId}
          onChange={(event) => setLessonId(event.target.value)}
          disabled={isGenerating || submitted}
        >
          {lessons.map((lesson) => (
            <option key={lesson.id} value={lesson.id}>
              {(lesson.moduleTitle || "Module 1") + " · " + lesson.title}
            </option>
          ))}
        </select>
      </div>

      <div className="field-group">
        <label htmlFor="studentAiQuizCount">Number of questions (2–10)</label>
        <input
          id="studentAiQuizCount"
          type="number"
          min="2"
          max="10"
          value={questionCount}
          onChange={(event) => setQuestionCount(Math.max(2, Math.min(10, Number(event.target.value) || 2)))}
          disabled={isGenerating}
        />
      </div>

      <div className="actions">
        <button type="button" className="button" onClick={handleGenerate} disabled={!lessonId || isGenerating}>
          {isGenerating ? "Generating…" : quiz ? "Generate another quiz" : "Generate practice quiz"}
        </button>
      </div>

      {message && <p role="alert" className="msg">{message}</p>}

      {quiz && (
        <div style={{ marginTop: "1.25rem" }}>
          <h3>{quiz.title}</h3>
          {!submitted && <p className="placeholder-text">Answer each question, then check your score.</p>}
          {submitted && (
            <p role="status"><strong>Your score: {score} / {quiz.questions.length}</strong></p>
          )}
          <ol>
            {quiz.questions.map((question, questionIndex) => (
              <li key={questionIndex} style={{ marginBottom: "1rem" }}>
                <strong>{question.prompt}</strong>
                <div className="quiz-options-list">
                  {question.options.map((option, optionIndex) => (
                    <label key={optionIndex} className="quiz-option-label">
                      <input
                        type="radio"
                        name={"student-ai-q-" + questionIndex}
                        checked={answers[questionIndex] === optionIndex}
                        disabled={submitted}
                        onChange={() => setAnswers((previous) => ({ ...previous, [questionIndex]: optionIndex }))}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
                {submitted && (
                  <p className="placeholder-text">
                    {answers[questionIndex] === question.correctIndex ? "Correct. " : "Review this one. "}
                    {question.explanation || ("Correct answer: " + question.options[question.correctIndex])}
                  </p>
                )}
              </li>
            ))}
          </ol>
          {submitted ? (
            <button type="button" className="button secondary" onClick={() => { setSubmitted(false); setAnswers({}); }}>
              Try this quiz again
            </button>
          ) : (
            <button type="button" className="button secondary" onClick={() => setSubmitted(true)} disabled={!allAnswered}>
              Check my answers
            </button>
          )}
        </div>
      )}
    </section>
  );
}