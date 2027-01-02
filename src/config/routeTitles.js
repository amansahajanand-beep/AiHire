import { PRICING_TITLE } from '../pages/pricing/seoTitle';
import { BLOG_PATH, BLOG_TITLE } from '../pages/blog/blogIndexMeta';
import { PRIVACY_PATH, PRIVACY_TITLE, TERMS_PATH, TERMS_TITLE } from '../pages/legal/titles';

// The one place that decides each page's browser-tab title. <RouteTitle> (App.jsx) applies it as soon as the route
// changes, before the page itself (or its lazy-loaded code) has rendered, so the tab never shows another page's title.
export const DEFAULT_TITLE = 'AI Recruitment Software | HireScop'; // same as the <title> in index.html (home page)

export const ROUTE_TITLES = {
  '/': DEFAULT_TITLE,
  '/pricing': PRICING_TITLE,
  '/pricing/starter': 'HireScop Starter & Growth Plans: Pay for Longer, Save More',
  '/features/ai-resume-screening-software': 'AI Resume Screening Software for Faster Hiring | HireScop',
  '/solutions/ai-high-volume-hiring-software': 'AI High Volume Hiring Software | HireScop',
  [BLOG_PATH]: BLOG_TITLE,
  '/about-us': 'About Us | HireScop',
  '/contact-us': 'Contact Us | HireScop',
  '/login': 'Log In to HireScop | AI Recruitment Platform',
  '/register': 'Sign Up for HireScop | Create Your Account',
  '/thank-you': 'Thank You for Creating Your Account | HireScop',
  '/verify-email': 'Verify Your Email | HireScop',
  '/accept-invite': 'Accept Your Invitation | HireScop',
  '/forgot-password': 'Forgot Password? Reset Your HireScop Password',
  '/reset-password': 'Reset Your Password | HireScop',
  [PRIVACY_PATH]: PRIVACY_TITLE,
  [TERMS_PATH]: TERMS_TITLE,
};

// Title and description for the signed-in dashboard pages (applied in <ProtectedRoute>). PRIVATE_TITLE is the fallback; each
// page has its own title below so browser tabs and history entries tell them apart.
export const PRIVATE_TITLE = 'AI Recruitment and Hiring Software | HireScop';
export const PRIVATE_DESCRIPTION = 'Manage jobs, candidates and AI resume screening securely in your HireScop workspace.';

export const NOT_FOUND_TITLE = 'Oops! Page Not Found | HireScop';

// The signed-in app pages and their tab titles, first match wins (so /jobs/create comes before /jobs/:id). Keep in step with
// the <Route>s in App.jsx: a path that is neither here nor above is the 404 page and gets NOT_FOUND_TITLE.
const APP_TITLES = [
  [/^\/dashboard$/, 'Dashboard | HireScop'],
  [/^\/candidates$/, 'Candidates | HireScop'],
  [/^\/candidates\/[^/]+$/, 'Candidate Details | HireScop'],
  [/^\/jobs$/, 'Jobs | HireScop'],
  [/^\/jobs\/create$/, 'Create Job | HireScop'],
  [/^\/jobs\/[^/]+$/, 'Job Details | HireScop'],
  [/^\/resume-screening$/, 'Resume Screening | HireScop'],
  [/^\/ai-analysis$/, 'AI Analysis | HireScop'],
  [/^\/automation$/, 'Automation Solutions | HireScop'],
  [/^\/hiring-activity$/, 'Hiring Activity | HireScop'],
  [/^\/settings$/, 'Settings | HireScop'],
  [/^\/admin$/, 'Admin Overview | HireScop'],
  [/^\/admin\/users$/, 'Admin Users | HireScop'],
  [/^\/admin\/users\/[^/]+$/, 'Admin User Details | HireScop'],
  [/^\/admin\/subscriptions$/, 'Admin Subscriptions | HireScop'],
  [/^\/admin\/sessions$/, 'Admin Login Activity | HireScop'],
  [/^\/admin\/blog$/, 'Admin Blog | HireScop'],
  [/^\/admin\/blog\/new$/, 'New Blog Post | HireScop'],
  [/^\/admin\/blog\/[^/]+$/, 'Edit Blog Post | HireScop'],
  [/^\/admin\/blog\/[^/]+\/preview$/, 'Preview Blog Post | HireScop'],
  [/^\/admin\/settings$/, 'Admin Settings | HireScop'],
  [/^\/blog\/[^/]+$/, 'Blog | HireScop'], // until the post has loaded, see setTitleForPath
];

// Titles that come with the page's data (a blog post's own title), remembered once it has loaded.
const LOADED_TITLES = new Map();

export function setTitleForPath(pathname, title) {
  LOADED_TITLES.set(pathname, title);
  document.title = titleForPath(window.location.pathname);
}

export function titleForPath(pathname) {
  const key = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (LOADED_TITLES.has(key)) return LOADED_TITLES.get(key);
  if (ROUTE_TITLES[key]) return ROUTE_TITLES[key];
  const app = APP_TITLES.find(([re]) => re.test(key));
  return app ? app[1] : NOT_FOUND_TITLE;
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
