import { getInMemoryUserToken } from "@/contexts/UserContext";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://priestservices.astroved.com';

export const getAuthToken = (): string | null => {
  const isValidToken = (t: any): t is string =>
    typeof t === 'string' && t.trim() !== '' && t !== 'undefined' && t !== 'null';

  // 1. Check in-memory UserContext token
  try {
    const memoryToken = getInMemoryUserToken();
    if (isValidToken(memoryToken)) return memoryToken.trim();
  } catch {
    // context not ready
  }

  // 2. Check environment variable token if provided
  const envAdminToken = process.env.NEXT_PUBLIC_ADMIN_TOKEN;
  if (isValidToken(envAdminToken)) return envAdminToken.trim();

  if (typeof window === 'undefined') return null;

  // 3. Admin-specific preference when on /admin routes (check cookie only)
  const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  if (isAdminRoute) {
    const adminMatch = document.cookie.match(/(?:^|;\s*)adminToken=([^;]+)/);
    if (adminMatch && isValidToken(adminMatch[1])) {
      const decoded = decodeURIComponent(adminMatch[1]);
      if (isValidToken(decoded)) return decoded.trim();
    }
  }

  // 4. Fallback: Check localStorage for normal user token
  try {
    const localToken = localStorage.getItem('token');
    if (isValidToken(localToken)) return localToken.trim();
  } catch {
    // localStorage might not be accessible
  }

  // 5. Fallback: Check document.cookie
  if (typeof document !== 'undefined') {
    const adminMatch = document.cookie.match(/(?:^|;\s*)adminToken=([^;]+)/);
    if (adminMatch && isValidToken(adminMatch[1]) && isAdminRoute) {
      const decoded = decodeURIComponent(adminMatch[1]);
      if (isValidToken(decoded)) return decoded.trim();
    }

    const match = document.cookie.match(/(?:^|;\s*)token=([^;]+)/) || document.cookie.match(/(?:^|;\s*)adminToken=([^;]+)/);
    if (match && isValidToken(match[1])) {
      const decoded = decodeURIComponent(match[1]);
      if (isValidToken(decoded)) return decoded.trim();
    }
  }

  return null;
};

export const clearAllClientAuthData = () => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.clear();
  } catch {
    // ignore storage errors
  }
  try {
    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const eqPos = cookie.indexOf('=');
      const name = (eqPos > -1 ? cookie.slice(0, eqPos) : cookie).trim();
      if (name) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
      }
    }
  } catch {
    // ignore cookie errors
  }
  try {
    window.dispatchEvent(new Event('auth:unauthorized'));
  } catch {
    // ignore event errors
  }
};

export const apiClient = async (endpoint: string, options: RequestInit = {}) => {
  const token = getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = 'Something went wrong';
    try {
      const error = await response.json();
      errorMessage = error.message || error.error || errorMessage;
    } catch {
      // If it's not JSON, fallback to status text
      errorMessage = response.statusText;
    }

    if (response.status === 429) {
      errorMessage = "You've made too many attempts. Please try again later.";
    } else if (response.status >= 500 && (!errorMessage || errorMessage === "Something went wrong" || errorMessage === "Internal Server Error")) {
      errorMessage = "We're having trouble connecting right now. Please try again in a moment.";
    }

    const isAuthOrOtpEndpoint = endpoint.includes('/api/otp/') || endpoint.includes('/api/auth/');
    if ((response.status === 401 || response.status === 403) && !isAuthOrOtpEndpoint && typeof window !== 'undefined') {
      clearAllClientAuthData();
    }

    throw new Error(errorMessage);
  }

  // Handle empty responses (like 204 No Content)
  const text = await response.text();
  if (!text || !text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch (err) {
    console.error("[api.ts] Failed to parse response text as JSON:", err, text.slice(0, 200));
    return {};
  }
};

