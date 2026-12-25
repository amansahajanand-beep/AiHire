import { apiPostJson, apiGet, apiPatchJson, apiPutJson, apiDelete } from './client';
import { apiConfig, getToken, setAuthSession, clearAuthSession, getStoredUser } from './config';

/** Register — matches frontend fields: name, email, company, city, country, password, confirmPassword */
export async function register({ name, email, password, confirmPassword, company, city, country }) {
  const data = await apiPostJson('/api/auth/register', {
    name,
    email,
    password,
    confirmPassword,
    company,
    city,
    country,
  });
  setAuthSession(data);
  return data;
}

/**
 * Sign-up that does NOT start a session: the new user is sent to the Thank You page and signs in from the Login page.
 * It calls the same endpoint as register() and returns the server's answer untouched (the access token in it is discarded).
 */
export async function registerWithoutSignIn({ name, email, password, confirmPassword, company, city, country, phone }) {
  return apiPostJson('/api/auth/register', { name, email, password, confirmPassword, company, city, country, phone });
}

/** Login — matches frontend fields: email, password */
// Spaces (also invisible ones) that come along when a password is copied from a chat or a document.
const PASTED_EDGES = /^[\s\u200B-\u200D\uFEFF]+|[\s\u200B-\u200D\uFEFF]+$/g;

export async function login({ email, password }) {
  let data;
  try {
    data = await apiPostJson('/api/auth/login', { email, password });
  } catch (err) {
    // Tried as typed first, so a password that really starts or ends with a space keeps working.
    const trimmed = password.replace(PASTED_EDGES, '');
    if (err?.status !== 401 || !trimmed || trimmed === password) throw err;
    data = await apiPostJson('/api/auth/login', { email, password: trimmed });
  }
  setAuthSession(data);
  return data;
}

export async function fetchMe() {
  return apiGet('/api/auth/me');
}

/** Plan, limits and usage: { plan, limits: { monthly_profiles, files_per_upload, max_jobs, allowed_extensions }, usage } */
export async function fetchPlan() {
  return apiGet('/api/auth/plan');
}

export function logout() {
  // Tells the server this was a deliberate sign-out (Admin Panel login tracking). Best effort: it never delays or blocks signing out,
  // and the browser is signed out either way. The token itself is simply discarded, as before.
  const token = getToken();
  if (token) {
    fetch(`${apiConfig.baseUrl}/api/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true }).catch(() => {});
  }
  clearAuthSession();
}

export function getCurrentUser() {
  return getStoredUser();
}

// A 404 here is never a normal answer from the current API (it answers 200, 400 or 503), so it means the server behind this
// site has no email-verification routes (an older deployment, or a dev proxy pointing at one): say that, not a bare "Not Found".
const NO_VERIFICATION_API = 'Email verification is not available on this server right now. Please try again later or contact support.';
const explainMissingRoute = (e) => {
  if (e && e.status === 404) e.message = NO_VERIFICATION_API;
  throw e;
};

export const verifyEmail = (token) => apiPostJson('/api/auth/verify-email', { token }).catch(explainMissingRoute);

export const resendVerification = (email) => apiPostJson('/api/auth/resend-verification', { email }).catch(explainMissingRoute);

export const forgotPassword = (email) => apiPostJson('/api/auth/forgot-password', { email });

export const resetPassword = ({ token, password, confirmPassword }) =>
  apiPostJson('/api/auth/reset-password', { token, password, confirmPassword });

export const changePassword = ({ currentPassword, password, confirmPassword }) =>
  apiPostJson('/api/auth/change-password', {
    current_password: currentPassword,
    password,
    confirmPassword,
  });

export async function setAvatar(image) {
  const user = await apiPutJson('/api/auth/avatar', { image });
  setAuthSession({ user });
  return user;
}

export async function removeAvatar() {
  const user = await apiDelete('/api/auth/avatar');
  setAuthSession({ user });
  return user;
}

export async function updateProfile({ name, phone, company }) {
  // fields left undefined are not sent, so the server only changes what was edited
  const user = await apiPatchJson('/api/auth/me', { name, phone, company });
  setAuthSession({ user });
  return user;
}

/** Records that the first-login platform tour was finished or skipped, so the server never offers it again. */
export async function completeTour() {
  const user = await apiPostJson('/api/auth/tour-complete', {});
  setAuthSession({ user });
  return user;
}
