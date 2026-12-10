import React from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DotGrid from "./components/DotGrid.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Courses from "./pages/Courses.jsx";
import CourseDetails from "./pages/CourseDetails.jsx";
import Instructor from "./pages/Instructor.jsx";
import Admin from "./pages/Admin.jsx";
import Profile from "./pages/Profile.jsx";
import VerifyCertificate from "./pages/VerifyCertificate.jsx";
import QuizAttempt from "./pages/QuizAttempt.jsx";
import About from "./pages/About.jsx";
import Features from "./pages/Features.jsx";
import HowItWorks from "./pages/HowItWorks.jsx";
import Faq from "./pages/Faq.jsx";
import Contact from "./pages/Contact.jsx";

// Configures application routes, backdrop canvas, navigation bar, and global footer.
export default function App() {
  const location = useLocation();
  const isQuizFullscreen = location.pathname.startsWith("/quiz/");

  return (
    <div className="app-container">
      <DotGrid
        dotSize={1.5}
        gap={30}
        baseColor="rgba(23, 24, 28, 0.14)"
        activeColor="#1F3FB0"
        proximity={160}
        shockRadius={110}
      />
      <Navbar />
      <div className="app-main-content">
        <Routes>
          {/* Home / Protected Dashboard */}
          <Route path="/" element={<Home />} />

          {/* Public Informational & Support Pages */}
          <Route path="/about" element={<About />} />
          <Route path="/features" element={<Features />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/contact" element={<Contact />} />

          {/* Authentication */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Courses */}
          <Route path="/courses" element={<Courses />} />
          <Route path="/course-details" element={<CourseDetails />} />
          <Route path="/verify-certificate/:certificateId" element={<VerifyCertificate />} />
          <Route
            path="/quiz/:quizId"
            element={
              <ProtectedRoute>
                <QuizAttempt />
              </ProtectedRoute>
            }
          />

          {/* Authenticated Profile */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* Instructor Dashboard */}
          <Route
            path="/instructor"
            element={
              <ProtectedRoute requiredRole="instructor">
                <Instructor />
              </ProtectedRoute>
            }
          />

          {/* Admin Dashboard */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <Admin />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!isQuizFullscreen && <Footer />}
    </div>
  );
}
