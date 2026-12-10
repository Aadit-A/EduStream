// API helper with token-authenticated endpoints and async handling
const envApiBase =
  typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE
    ? String(import.meta.env.VITE_API_BASE).trim().replace(/\/+$/, "")
    : "";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

const API_BASE =
  envApiBase ||
  (typeof window !== "undefined" && !isLocalhost
    ? `${window.location.origin}/api`
    : "http://localhost:3001");

const TOKEN_KEY = "accessToken";

function requestHeaders(includeJson = false) {
  const headers = includeJson ? { "Content-Type": "application/json" } : {};
  const token = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(TOKEN_KEY) : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function apiGet(path) {
  try {
    const res = await fetch(`${API_BASE}${path}`, { headers: requestHeaders() });
    if (!res.ok) throw new Error("Request failed");
    return await res.json();
  } catch (err) {
    console.error(err);
    return [];
  }
}

export async function apiPost(path, data) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: requestHeaders(true),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      if (errData && errData.message) return errData;
      throw new Error("Request failed");
    }
    return await res.json();
  } catch (err) {
    console.error(err);
    return null;
  }
}

export async function apiPatch(path, data) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "PATCH",
      headers: requestHeaders(true),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      if (errData && errData.message) return errData;
      throw new Error("Request failed");
    }
    return await res.json();
  } catch (err) {
    console.error(err);
    return null;
  }
}

export async function apiDelete(path) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "DELETE",
      headers: requestHeaders(),
    });
    return res.ok;
  } catch (err) {
    console.error(err);
    return false;
  }
}

export async function apiUpload(path, formData) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: requestHeaders(false),
      body: formData,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return data || { message: "Upload failed." };
    }
    return data;
  } catch (err) {
    console.error(err);
    return { message: "Network error during upload." };
  }
}

export function getVideoStreamUrl(videoId) {
  const token = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(TOKEN_KEY) : null;
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${API_BASE}/videos/${encodeURIComponent(videoId)}/stream${query}`;
}

export { API_BASE, TOKEN_KEY };
