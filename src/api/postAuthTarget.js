import { apiConfig, getToken, getStoredUser, clearAuthSession } from './config';

/*
 * "Where to go after sign-in / sign-up". Reuses the app's one session (token + user from ./config) and only adds
 * a short-lived, validated return target, kept in sessionStorage so it survives a reload and the Login <-> Register hop.
 */

const KEY = 'hireai_post_auth_target';
const TTL_MS = 30 * 60 * 1000;
const SESSION_CHECK_TIMEOUT_MS = 5000;
// Auth screens are never valid destinations (prevents redirect loops).
const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];

/** Returns a safe in-app path ("/pricing?plan=growth") or '' when the value is not a plain internal path. */
export function sanitizeReturnPath(value) {
  if (typeof value !== 'string') return '';
  const v = value.trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\') || /[^\x20-\x7e]/.test(v)) return '';
  let url;
  try {
    url = new URL(v, 'http://internal.invalid');
  } catch {
    return '';
  }
  if (url.origin !== 'http://internal.invalid') return '';
  if (AUTH_PATHS.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return '';
  return url.pathname + url.search + url.hash;
}

export function setPostAuthTarget(path) {
  const safe = sanitizeReturnPath(path);
  if (!safe) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path: safe, at: Date.now() }));
  } catch { /* storage unavailable: the user simply lands on the dashboard */ }
}

/** Reads and clears the stored target. Returns '' when none, expired or invalid. */
export function consumePostAuthTarget() {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return '';
    const { path, at } = JSON.parse(raw);
    if (!at || Date.now() - at > TTL_MS) return '';
    return sanitizeReturnPath(path);
  } catch {
    return '';
  }
}

/** Where to send the user after a successful login/register. `routerFrom` is a ProtectedRoute-style state.from. */
export function resolvePostAuthPath(routerFrom, fallback = '/dashboard') {
  const stored = consumePostAuthTarget();
  return sanitizeReturnPath(routerFrom) || stored || fallback;
}

/**
 * Asks the API whether the stored session is still accepted (GET /api/auth/me).
 *   'valid'       the API confirmed it (2xx).
 *   'invalid'     no stored login, or the API answered 401 (the dead session is cleared).
 *   'unconfirmed' timeout, network failure or a server error: the stored login is kept, but it is NOT taken as proof of
 *                 sign-in. This is only a UI shortcut; every protected API call checks the token again on the server.
 */
export async function checkSession() {
  if (!getToken() || !getStoredUser()) return 'invalid';
  // A server that accepts the request but never answers must not leave the caller waiting forever.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SESSION_CHECK_TIMEOUT_MS);
  try {
    const res = await fetch(`${apiConfig.baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${getToken()}` }, signal: controller.signal });
    if (res.status === 401) {
      clearAuthSession();
      return 'invalid';
    }
    return res.ok ? 'valid' : 'unconfirmed';
  } catch {
    return 'unconfirmed';
  } finally {
    clearTimeout(timer);
  }
}

/** True only when the API has confirmed the session. */
export async function hasValidSession() {
  return (await checkSession()) === 'valid';
}
