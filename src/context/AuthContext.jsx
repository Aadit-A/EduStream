import React, { createContext, useContext, useState, useEffect } from "react";
import {
  getCurrentUser,
  isLoggedIn as checkIsLoggedIn,
  loginUser,
  registerUser,
  verifyOtp as verifyOtpService,
  resendOtp as resendOtpService,
  logoutUser as rawLogoutUser,
} from "../services/auth.js";

const AuthContext = createContext(null);

// Provides reactive authentication state and auth actions to the application.
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(getCurrentUser);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setCurrentUser(getCurrentUser());
    setLoading(false);

    // Listen for storage changes across tabs or window events
    const handleStorageChange = () => {
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Initiates credential login and stores user state if verification completes.
  const login = async (email, password) => {
    const result = await loginUser(email, password);
    if (result.success) {
      setCurrentUser(result.user);
    }
    return result;
  };

  // Submits new account registration details to start OTP verification.
  const register = async (userData) => {
    const result = await registerUser(userData);
    return result;
  };

  // Verifies a 6-digit OTP code and updates authenticated user context state.
  const verifyOtp = async (email, otp, purpose) => {
    const result = await verifyOtpService(email, otp, purpose);
    if (result.success && result.user) {
      setCurrentUser(result.user);
    }
    return result;
  };

  // Resends a verification OTP code for the given email and purpose.
  const resendOtp = async (email, purpose) => {
    return await resendOtpService(email, purpose);
  };

  // Clears the session token and resets authenticated user state.
  const logout = () => {
    rawLogoutUser(false);
    setCurrentUser(null);
  };

  const value = {
    currentUser,
    setCurrentUser,
    isLoggedIn: Boolean(currentUser),
    login,
    register,
    verifyOtp,
    resendOtp,
    logout,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom hook for accessing authentication context state and helpers.
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
