import { apiPostJson, apiGet, apiPatchJson, apiPutJson, apiDelete } from './client';
import { setAuthSession, clearAuthSession, getStoredUser } from './config';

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
export async function registerWithoutSignIn({ name, email, password, confirmPassword, company, city, country }) {
  return apiPostJson('/api/auth/register', { name, email, password, confirmPassword, company, city, country });
}

/** Login — matches frontend fields: email, password */
export async function login({ email, password }) {
  const data = await apiPostJson('/api/auth/login', { email, password });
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
  clearAuthSession();
}

export function getCurrentUser() {
  return getStoredUser();
}

export const verifyEmail = (token) => apiPostJson('/api/auth/verify-email', { token });

export const resendVerification = (email) => apiPostJson('/api/auth/resend-verification', { email });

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

export async function updateProfile({ name, phone }) {
  const user = await apiPatchJson('/api/auth/me', { name, phone });
  setAuthSession({ user });
  return user;
}

/** Records that the first-login platform tour was finished or skipped, so the server never offers it again. */
export async function completeTour() {
  const user = await apiPostJson('/api/auth/tour-complete', {});
  setAuthSession({ user });
  return user;
}
