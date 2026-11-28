import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '').replace(/\/api$/, '');

const TOKEN_KEY = 'pm_token';

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage unavailable */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

const emit = (name) => window.dispatchEvent(new CustomEvent(name));

/*
 * Cold-start detection: Render's free tier sleeps when idle and the first request
 * can take 30–60s. If any request is still pending after SLOW_AFTER_MS we emit
 * `server:slow`; once everything settles we emit `server:ready`.
 */
const SLOW_AFTER_MS = 3500;
let pending = 0;
let slowTimer = null;

function trackStart(config) {
  if (config.skipSlowTracking) return;
  pending += 1;
  if (!slowTimer) slowTimer = setTimeout(() => emit('server:slow'), SLOW_AFTER_MS);
}

function trackEnd(config) {
  if (config?.skipSlowTracking) return;
  pending = Math.max(0, pending - 1);
  if (pending === 0) {
    clearTimeout(slowTimer);
    slowTimer = null;
    emit('server:ready');
  }
}

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 90_000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  trackStart(config);
  return config;
});

api.interceptors.response.use(
  (response) => {
    trackEnd(response.config);
    return response;
  },
  (error) => {
    trackEnd(error.config);
    // Auto logout on 401 (expired/invalid token) — except for the login call itself.
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect) {
      tokenStore.clear();
      emit('auth:logout');
    }
    return Promise.reject(error);
  }
);

/** Wakes a sleeping backend without going through the auth interceptors. */
export function pingHealth() {
  return axios.get(`${API_URL}/health`, { timeout: 90_000 });
}
