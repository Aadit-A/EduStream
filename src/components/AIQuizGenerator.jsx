import React, { useEffect, useState } from "react";
import { apiGet, apiPost } from "../api/api.js";

// Renders the instructor UI for generating draft MCQ quiz questions from a lesson.
export default function AIQuizGenerator({ courseId, onUseQuestions }) {
  const [lessons, setLessons] = useState([]);
  const [lessonId, setLessonId] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [generatedQuiz, setGeneratedQuiz] = useState(null);
  const [message, setMessage] = useState("");
  const [isLoadingLessons, setIsLoadingLessons] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadLessons() {
      if (!courseId) {
        setLessons([]);
        setLessonId("");
        setGeneratedQuiz(null);
        return;
      }
      setIsLoadingLessons(true);
      const result = await apiGet(`/lessons/course/${encodeURIComponent(courseId)}`);
      if (!cancelled) {
        const list = Array.isArray(result) ? result : [];
        setLessons(list);
        setLessonId(list[0]?.id || "");
        setGeneratedQuiz(null);
        setIsLoadingLessons(false);
      }
    }
    loadLessons();
    return () => { cancelled = true; };
  }, [courseId]);

  // Requests AI-generated MCQ questions for the selected lesson and populates the draft.
  const handleGenerate = async () => {
    if (!lessonId || isGenerating) return;
    setIsGenerating(true);
    setMessage("");
    setGeneratedQuiz(null);
    const result = await apiPost(`/ai/lessons/${encodeURIComponent(lessonId)}/quiz`, {
      questionCount: Number(questionCount),
    });
    setIsGenerating(false);
    if (Array.isArray(result?.questions) && result.questions.length) {
      setGeneratedQuiz(result);
    } else {
      setMessage(result?.message || "Could not generate quiz questions. Please try again.");
    }
  };

  const selectedLesson = lessons.find((lesson) => String(lesson.id) === String(lessonId));

  return (
    <section className="panel-card" style={{ margin: "1rem 0" }} aria-labelledby="aiQuizHeading">
      <p className="eyebrow">Gemini AI</p>
      <h3 id="aiQuizHeading" style={{ marginTop: 0 }}>Generate a quiz from a lesson</h3>
      <p className="placeholder-text">
        Generated questions are only a draft. Review and edit them in the quiz builder before saving.
      </p>
      <div className="field-group">
        <label htmlFor="aiQuizLesson">Lesson</label>
        <select id="aiQuizLesson" value={lessonId} onChange={(event) => setLessonId(event.target.value)} disabled={isLoadingLessons}>
          <option value="">{isLoadingLessons ? "Loading lessons…" : "-- Choose a lesson --"}</option>
          {lessons.map((lesson) => (
            <option key={lesson.id} value={lesson.id}>{lesson.moduleTitle} · {lesson.title}</option>
          ))}
        </select>
      </div>
      <div className="field-group">
        <label htmlFor="aiQuizQuestionCount">Number of questions (2–10)</label>
        <input
          id="aiQuizQuestionCount"
          type="number"
          min="2"
          max="10"
          value={questionCount}
          onChange={(event) => setQuestionCount(Math.max(2, Math.min(10, Number(event.target.value) || 2)))}
        />
      </div>
      <button type="button" className="button secondary" onClick={handleGenerate} disabled={!lessonId || isGenerating}>
        {isGenerating ? "Generating…" : "Generate questions"}
      </button>
      {message && <p role="alert" className="msg">{message}</p>}
      {generatedQuiz && (
        <div style={{ marginTop: "1rem" }}>
          <h4>{generatedQuiz.title}</h4>
          <ol>
            {generatedQuiz.questions.map((question, index) => (
              <li key={`${index}-${question.prompt}`} style={{ marginBottom: "0.8rem" }}>
                <strong>{question.prompt}</strong>
                <ul>{question.options.map((option, optionIndex) => (
                  <li key={`${optionIndex}-${option}`}>
                    {option}{optionIndex === question.correctIndex ? " (correct)" : ""}
                  </li>
                ))}</ul>
                {question.explanation && <p className="placeholder-text">{question.explanation}</p>}
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="button"
            onClick={() => onUseQuestions({
              ...generatedQuiz,
              moduleTitle: selectedLesson?.moduleTitle || generatedQuiz.moduleTitle,
            })}
          >
            Review and edit in quiz builder
          </button>
        </div>
      )}
    </section>
  );
}
