
const API =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:8000/api";

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("nexus_access");
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem("nexus_refresh");

  if (!refresh) return null;

  try {
    const response = await fetch(`${API}/auth/token/refresh/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh })
    });

    if (!response.ok) {
      localStorage.removeItem("nexus_access");
      localStorage.removeItem("nexus_refresh");
      return null;
    }

    const data = await response.json();

    localStorage.setItem("nexus_access", data.access);

    if (data.refresh) {
      localStorage.setItem("nexus_refresh", data.refresh);
    }

    return data.access;
  } catch {
    return null;
  }
}

export async function api<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const makeRequest = (token: string | null) =>
    fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      },
      cache: "no-store"
    });

  let response = await makeRequest(getToken());

  if (response.status === 401 && typeof window !== "undefined") {
    const newToken = await refreshAccessToken();

    if (newToken) {
      response = await makeRequest(newToken);
    }
  }

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Request failed: ${response.status}`);
  }

  return response.json();
}
