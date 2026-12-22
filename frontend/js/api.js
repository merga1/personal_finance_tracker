// Shared API client for Personal Finance Tracker

// Replace this with your deployed backend URL (e.g. https://your-service.onrender.com/api)
const PROD_API_BASE = "https://personal-finance-tracker-api-bs8s.onrender.com/api";

function resolveApiBase() {
  if (typeof window === "undefined") return "http://localhost:3000/api";
  if (window.API_BASE) return window.API_BASE.replace(/\/+$/, "");

  const host = window.location.hostname;
  const isLocal =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "" ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);

  return isLocal ? `http://${host || "localhost"}:3000/api` : PROD_API_BASE;
}

export const API_BASE = resolveApiBase();

export function getToken() {
  return localStorage.getItem("token");
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
}

export function requireAuth() {
  const token = getToken();
  if (!token) {
    window.location.href = "login.html";
    return false;
  }
  return true;
}

export async function apiCall(endpoint, method = "GET", data = null) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const options = { method, headers };
  if (data !== null && method !== "GET" && method !== "HEAD") {
    options.body = JSON.stringify(data);
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, options);

    if (response.status === 401 && !endpoint.startsWith("/auth/")) {
      clearSession();
      window.location.href = "login.html";
      return { error: true, status: 401, message: "Session expired. Please sign in again." };
    }

    const text = await response.text();
    let payload = {};
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }
    }

    if (!response.ok) {
      return {
        ...payload,
        error: true,
        status: response.status,
        message: payload.message || `Request failed (${response.status} ${response.statusText})`,
      };
    }

    return payload;
  } catch (err) {
    return {
      error: true,
      status: 0,
      message: err.message || "Network error. Please check if the server is running.",
    };
  }
}

export async function downloadExport(endpoint, filename) {
  const token = getToken();
  if (!token) {
    window.location.href = "login.html";
    return { error: true, message: "Please sign in first." };
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      clearSession();
      window.location.href = "login.html";
      return { error: true, message: "Session expired." };
    }

    if (!response.ok) {
      throw new Error(`Export failed (${response.status})`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    return { ok: true };
  } catch (err) {
    return { error: true, message: err.message || "Download failed." };
  }
}
