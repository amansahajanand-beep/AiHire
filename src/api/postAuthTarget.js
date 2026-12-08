import { apiConfig, getToken, getStoredUser, clearAuthSession } from './config';

/*
 * "Where to go after sign-in / sign-up". Reuses the app's one session (token + user from ./config) and only adds
 * a short-lived, validated return target, kept in sessionStorage so it survives a reload and the Login <-> Register hop.
 */

const KEY = 'hireai_post_auth_target';
const TTL_MS = 30 * 60 * 1000;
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
 * True when the visitor holds a session the API still accepts. No token/user = signed out. Otherwise the token is
 * checked against /api/auth/me; only a 401 (which also clears the dead session) means signed out, so an offline
 * visitor with a valid-looking session is not bounced to the sign-up page.
 */
export async function hasValidSession() {
  if (!getToken() || !getStoredUser()) return false;
  try {
    const res = await fetch(`${apiConfig.baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (res.status === 401) {
      clearAuthSession();
      return false;
    }
    return true;
  } catch {
    return true;
  }
}
