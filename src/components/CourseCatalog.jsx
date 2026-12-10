import React, { useEffect, useRef } from "react";
import { animate, stagger } from "animejs";
import CourseCard from "./CourseCard.jsx";
import EmptyState from "./EmptyState.jsx";

// Displays the searchable, filterable, and sortable course catalog grid.
export default function CourseCatalog({
  courses = [],
  sortDirection,
  onSortChange,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  availableCategories = [],
  enrollmentsByCourse = {},
  enrollingId = null,
  onEnroll,
}) {
  const gridRef = useRef(null);

  useEffect(() => {
    if (!gridRef.current || courses.length === 0) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const cards = gridRef.current.querySelectorAll(".catalog-card");
    if (cards.length) {
      animate(cards, {
        opacity: [0, 1],
        translateY: [14, 0],
        duration: 460,
        delay: stagger(50),
        ease: "outCubic",
      });
    }
  }, [courses.length, sortDirection, selectedCategory]);

  return (
    <section className="catalog-section" aria-label="Course Collection">
      <div className="catalog-header">
        <div className="catalog-header-text">
          <span className="archive-eyebrow">The Collection</span>
          <h2 className="catalog-heading">Complete Course Index</h2>
          <p className="catalog-subcopy">
            Search, filter by discipline, or enroll directly in any published volume.
          </p>
        </div>

        <div className="catalog-toolbar">
          <p id="courseCount" className="catalog-count">
            Published Courses: <strong>{courses.length}</strong>
          </p>

          <div className="catalog-sort">
            <label htmlFor="searchCourses" className="catalog-sort-label">
              Search
            </label>
            <input
              id="searchCourses"
              type="search"
              className="catalog-sort-select"
              placeholder="Keyword or title..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>

          <div className="catalog-sort">
            <label htmlFor="filterCategory" className="catalog-sort-label">
              Category
            </label>
            <select
              id="filterCategory"
              className="catalog-sort-select"
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              <option value="all">All Categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="catalog-sort">
            <label htmlFor="sortCourses" className="catalog-sort-label">
              Sort by title
            </label>
            <select
              id="sortCourses"
              className="catalog-sort-select"
              value={sortDirection}
              onChange={(e) => onSortChange(e.target.value)}
            >
              <option value="az">A–Z</option>
              <option value="za">Z–A</option>
            </select>
          </div>
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          title="No published courses match your filter."
          message="Try clearing your search or selecting All Categories."
          variant="catalog"
        />
      ) : (
        <div ref={gridRef} id="coursesContainer" className="catalog-grid" aria-live="polite">
          {courses.map((course, index) => (
            <CourseCard
              key={course.id}
              course={course}
              index={index}
              enrollment={enrollmentsByCourse[String(course.id)]}
              enrollingId={enrollingId}
              onEnroll={onEnroll}
            />
          ))}
        </div>
      )}
    </section>
  );
}
