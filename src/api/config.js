// The Vite proxy exists in `npm run dev`, and in `vite preview` when the build was made with VITE_PREVIEW_PROXY=true
// (see preview.proxy in vite.config.js; use it to try a production build through a tunnel). Normal deployed builds
// leave that flag unset and call the API directly.
const useProxy =
  (import.meta.env.DEV && import.meta.env.VITE_USE_PROXY !== 'false') || import.meta.env.VITE_PREVIEW_PROXY === 'true';

export const apiConfig = {
  // When proxy is on, browser calls same-origin /api → Vite → FastAPI
  baseUrl: useProxy ? '' : (import.meta.env.VITE_API_BASE_URL || 'https://ai-hire-chi.vercel.app'),
};

export function getToken() {
  return localStorage.getItem('hireai_token') || '';
}

export function setAuthSession({ access_token, user }) {
  if (access_token) localStorage.setItem('hireai_token', access_token);
  if (user) {
    localStorage.setItem('hireai_user', JSON.stringify(user));
    // Lets already-mounted UI (e.g. the header avatar) pick up the change.
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('hireai:user-updated'));
  }
}

export function clearAuthSession() {
  localStorage.removeItem('hireai_token');
  localStorage.removeItem('hireai_user');
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('hireai:user-updated'));
  // Saved list filters belong to the signed-in person; never carry them over to the next one.
  try {
    Object.keys(sessionStorage).filter((k) => k.startsWith('hireai_candidate_filters')).forEach((k) => sessionStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('hireai_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
