import React from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import NotificationBell from "./NotificationBell.jsx";

function NavIcon({ kind }) {
  if (kind === "home") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V9.5z" />
      </svg>
    );
  }
  if (kind === "books") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (kind === "studio") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="14" rx="2" />
        <path d="M8 20h8M12 18v2" />
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
  }
  if (kind === "user") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
      </svg>
    );
  }
  return null;
}

export default function Navbar() {
  const { currentUser, isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const initial = (currentUser?.name || "L").trim().charAt(0).toUpperCase();

  return (
    <header className="site-header site-header-glass">
      <nav className="top-nav">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <span className="pulse-beacon-dot" />
          </span>
          <span className="brand-title">LearnFlow</span>
          <span className="brand-badge">Archive</span>
        </Link>

        <div className="nav-links nav-dock">
          <NavLink to="/" end className="nav-dock-link">
            <NavIcon kind="home" />
            <span>Home</span>
          </NavLink>
          <NavLink to="/courses" className="nav-dock-link">
            <NavIcon kind="books" />
            <span>Browse Courses</span>
          </NavLink>

          {!isLoggedIn ? (
            <>
              <NavLink to="/register" className="nav-dock-link">
                <span>Register</span>
              </NavLink>
              <NavLink to="/login" className="nav-dock-link nav-cta-pill">
                <span>Login</span>
              </NavLink>
            </>
          ) : (
            <>
              {currentUser?.role === "instructor" && (
                <NavLink to="/instructor" className="nav-dock-link">
                  <NavIcon kind="studio" />
                  <span>Instructor Panel</span>
                </NavLink>
              )}
              {currentUser?.role === "admin" && (
                <NavLink to="/admin" className="nav-dock-link">
                  <NavIcon kind="shield" />
                  <span>Admin Panel</span>
                </NavLink>
              )}
              <NavLink to="/profile" className="nav-dock-link">
                <NavIcon kind="user" />
                <span>Profile</span>
              </NavLink>
              <NotificationBell />
              <span id="welcomeMsg" className="user-badge-header">
                <span className="user-avatar-chip" aria-hidden="true">
                  {initial}
                </span>
                <span>Welcome, {currentUser?.name}</span>
              </span>
              <button
                type="button"
                className="button secondary nav-logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
