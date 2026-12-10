import { apiGet, apiPost, TOKEN_KEY } from "../api/api.js";

// Fetches the list of platform users from the API.
export async function getUsers() {
  return await apiGet("/users");
}

// Saves the JWT token and sanitized user profile to sessionStorage.
function persistSession(result) {
  const currentUser = result.user || {
    id: result.id,
    name: result.name,
    email: result.email,
    role: result.role,
  };

  if (result.token && typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(TOKEN_KEY, result.token);
    sessionStorage.setItem("currentUser", JSON.stringify(currentUser));
  }

  return currentUser;
}

// Calls the registration endpoint to initiate signup OTP verification.
export async function registerUser(userData) {
  const newUser = {
    name: userData.name.trim(),
    email: userData.email.trim().toLowerCase(),
    password: userData.password,
    role: userData.role,
  };

  const result = await apiPost("/auth/register", newUser);

  if (result && result.requiresOtp) {
    return {
      success: true,
      requiresOtp: true,
      email: result.email || newUser.email,
      purpose: result.purpose || "register",
      message: result.message,
    };
  }

  if (!result || result.message) {
    return {
      success: false,
      message: result?.message || "Something went wrong. Please try again.",
    };
  }

  const currentUser = persistSession(result);
  return {
    success: true,
    user: currentUser,
  };
}

// Authenticates user credentials or starts login OTP verification.
export async function loginUser(email, password) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const result = await apiPost("/auth/login", {
    email: normalizedEmail,
    password,
  });

  if (result && result.requiresOtp) {
    return {
      success: true,
      requiresOtp: true,
      email: result.email || normalizedEmail,
      purpose: result.purpose || "login",
      message: result.message,
    };
  }

  if (!result || result.message) {
    return {
      success: false,
      message: result?.message || "Invalid email or password.",
    };
  }

  const currentUser = persistSession(result);
  return {
    success: true,
    user: currentUser,
  };
}

// Verifies a signup or login OTP and persists the issued user session.
export async function verifyOtp(email, otp, purpose) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const result = await apiPost("/auth/verify-otp", {
    email: normalizedEmail,
    otp: String(otp).trim(),
    purpose,
  });

  if (!result || (!result.token && result.message)) {
    return {
      success: false,
      message: result?.message || "OTP verification failed. Please try again.",
    };
  }

  const currentUser = persistSession(result);
  return {
    success: true,
    user: currentUser,
    welcomeEmailSent: Boolean(result.welcomeEmailSent),
  };
}

// Requests a new verification OTP for signup, login, or password reset.
export async function resendOtp(email, purpose) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const result = await apiPost("/auth/resend-otp", {
    email: normalizedEmail,
    purpose,
  });

  if (!result || result.retryAfterSeconds !== undefined || !result.cooldownSeconds) {
    return {
      success: false,
      message: result?.message || "Unable to resend OTP. Please try again.",
      retryAfterSeconds: result?.retryAfterSeconds,
    };
  }

  return {
    success: true,
    message: result.message,
    cooldownSeconds: result.cooldownSeconds,
  };
}

// Initiates password recovery by sending a reset OTP to the user's email.
export async function requestPasswordReset(email) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const result = await apiPost("/auth/forgot-password", { email: normalizedEmail });

  if (result && result.requiresOtp) {
    return {
      success: true,
      requiresOtp: true,
      email: result.email || normalizedEmail,
      purpose: "reset",
      message: result.message,
    };
  }

  return {
    success: false,
    message: result?.message || "Unable to send password reset code.",
  };
}

// Verifies a password-reset OTP and returns a short-lived reset token.
export async function verifyResetOtp(email, otp) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const result = await apiPost("/auth/verify-reset-otp", {
    email: normalizedEmail,
    otp: String(otp).trim(),
  });

  if (!result || !result.resetToken) {
    return {
      success: false,
      message: result?.message || "Invalid or expired OTP.",
    };
  }

  return {
    success: true,
    resetToken: result.resetToken,
    email: result.email || normalizedEmail,
    message: result.message,
  };
}

// Submits a new password authorized by the verified reset token.
export async function resetPassword(resetToken, newPassword, confirmPassword) {
  const result = await apiPost("/auth/reset-password", {
    resetToken,
    newPassword,
    confirmPassword,
  });

  if (!result || !result.message || result.message.toLowerCase().includes("expired") || result.message.toLowerCase().includes("invalid") || result.message.toLowerCase().includes("match") || result.message.toLowerCase().includes("required") || result.message.toLowerCase().includes("at least")) {
    return {
      success: false,
      message: result?.message || "Unable to reset password.",
    };
  }

  return {
    success: true,
    message: result.message,
  };
}

// ── Session persistence helpers ──
export function getCurrentUser() {
  if (typeof sessionStorage === "undefined") {
    return null;
  }

  const rawCurrentUser = sessionStorage.getItem("currentUser");

  if (!rawCurrentUser) {
    return null;
  }

  try {
    const currentUser = JSON.parse(rawCurrentUser);
    return currentUser && typeof currentUser === "object" ? currentUser : null;
  } catch (error) {
    console.error("Unable to parse current user from sessionStorage.", error);
    return null;
  }
}

// Returns true when a valid user session exists in storage.
export function isLoggedIn() {
  return Boolean(getCurrentUser());
}

// Clears stored auth session keys and optionally redirects to the login page.
export function logoutUser(redirect = true) {
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.removeItem("currentUser");
    sessionStorage.removeItem(TOKEN_KEY);
  }
  if (redirect && typeof window !== "undefined") {
    window.location.href = "/login";
  }
}

// Redirects unauthenticated visitors to the login page and returns auth status.
export function requireLogin() {
  if (!isLoggedIn()) {
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    return false;
  }
  return true;
}

// Checks whether the current user matches the required role or redirects home.
export function requireRole(requiredRole) {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    return false;
  }

  if (currentUser.role !== requiredRole) {
    return false;
  }

  return true;
}
