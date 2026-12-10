import { PRICING_SEO } from '../pages/pricing/content';
import { PRIVACY, TERMS } from '../pages/legal/content';

// The one place that decides each page's browser-tab title. <RouteTitle> (App.jsx) applies it as soon as the route
// changes, before the page itself (or its lazy-loaded code) has rendered, so the tab never shows another page's title.
export const DEFAULT_TITLE = 'AI Recruitment Software | HireScop'; // same as the <title> in index.html (home page)

export const ROUTE_TITLES = {
  '/': DEFAULT_TITLE,
  '/pricing': PRICING_SEO.title,
  '/pricing/starter': 'HireScop Starter & Growth Plans: Pay for Longer, Save More',
  '/about-us': 'About Us | HireScop',
  '/contact-us': 'Contact Us | HireScop',
  '/login': 'Log In to HireScop | AI Recruitment Platform',
  '/register': 'Sign Up for HireScop | Create Your Account',
  '/thank-you': 'Thank You for Creating Your Account | HireScop',
  '/verify-email': 'Verify Your Email | HireScop',
  '/forgot-password': 'Forget Password | HireScop',
  '/reset-password': 'Reset Your Password | HireScop',
  [PRIVACY.path]: PRIVACY.metaTitle,
  [TERMS.path]: TERMS.metaTitle,
};

// Title and description shared by every signed-in dashboard page (applied in <ProtectedRoute>).
export const PRIVATE_TITLE = 'AI Recruitment and Hiring Software | HireScop';
export const PRIVATE_DESCRIPTION = 'Manage jobs, candidates and AI resume screening securely in your HireScop workspace.';

export const NOT_FOUND_TITLE = 'Oops! Page Not Found | HireScop';

// The signed-in app pages (they all share PRIVATE_TITLE). Keep in step with the <Route>s in App.jsx: a path that is neither
// here nor above is the 404 page and gets NOT_FOUND_TITLE.
const APP_PATHS = [
  /^\/(dashboard|candidates|jobs|jobs\/create|resume-screening|ai-analysis|automation|hiring-activity|settings)$/,
  /^\/(candidates|jobs)\/[^/]+$/,
];

export function titleForPath(pathname) {
  const key = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (ROUTE_TITLES[key]) return ROUTE_TITLES[key];
  return APP_PATHS.some((re) => re.test(key)) ? PRIVATE_TITLE : NOT_FOUND_TITLE;
}

/**
 * Keeps the tab title in step with the address bar. React Router changes the URL (history.pushState) the instant a link is
 * clicked, but React only commits the new page once its lazy chunk has downloaded, so anything done from a component
 * would show the previous page's title until then. Hooking the history calls (and Back/Forward) updates it with the URL.
 * Called once, before React starts, which also sets the title for a direct visit that received the generic HTML.
 */
export function syncTitleWithUrl() {
  const apply = () => { document.title = titleForPath(window.location.pathname); };
  ['pushState', 'replaceState'].forEach((method) => {
    const original = window.history[method];
    window.history[method] = function patched(...args) {
      const result = original.apply(this, args);
      apply();
      return result;
    };
  });
  window.addEventListener('popstate', apply);
  apply();
}
