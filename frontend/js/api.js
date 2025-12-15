const API_BASE = "http://localhost:3000/api";

export async function apiCall(endpoint, method = "GET", data = null) {
  const headers = { "Content-Type": "application/json" };
  const token = localStorage.getItem("token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
    body: data ? JSON.stringify(data) : null,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, options);
  
  if (!response.ok) {
     const text = await response.text();
     try {
         return JSON.parse(text); // Try to parse error json
     } catch (e) {
         return { message: `Request failed: ${response.status} ${response.statusText}` }; // Fallback
     }
  }

  return response.json();
}
