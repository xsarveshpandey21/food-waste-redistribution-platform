import axios from 'axios';
import { env } from './env';

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

// The token lives in memory; AuthProvider keeps it in sync with localStorage.
let accessToken = null;
let onUnauthorized = null;

export function setAccessToken(token) {
  accessToken = token || null;
}

export function getAccessToken() {
  return accessToken;
}

// AuthProvider registers what happens on a 401 (log out, toast, redirect).
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // A failed login is a normal form error, not an expired session
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && accessToken && !isAuthAttempt && onUnauthorized) {
      onUnauthorized();
    }
    return Promise.reject(error);
  },
);

// Unwrap the {success, data, message} envelope
export const unwrap = (res) => res.data.data;
