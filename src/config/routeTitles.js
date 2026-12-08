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
  '/forgot-password': 'Forgot Password? Reset Your HireScop Password',
  '/reset-password': 'Reset Your Password | HireScop',
  [PRIVACY.path]: PRIVACY.metaTitle,
  [TERMS.path]: TERMS.metaTitle,
};

export function titleForPath(pathname) {
  const key = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ROUTE_TITLES[key] ?? DEFAULT_TITLE;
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
