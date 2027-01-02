import { createElement, lazy } from 'react';
import { PRIVACY_PATH, TERMS_PATH } from './pages/legal/titles';

/*
 * Every page except the home page is its own download, so a visitor who only reads the home page does not pay for Pricing, Login,
 * Register, the legal text and so on (about a sixth of the first JavaScript download).
 *
 * The catch with lazy pages is the blank flash: the public pages are pre-rendered into HTML, and if React has to wait for the page's
 * code it first shows an empty screen in its place. So main.jsx calls preloadFor(path) BEFORE React starts: the current page's code
 * is already here when it renders, `Loaded` is set, and the page appears with no gap (the pre-rendered HTML stays on screen while
 * the code downloads). Links also preload their page when pointed at, focused or touched, so clicking one is instant too.
 */
function lazyRoute(loader) {
  let Loaded = null;
  let pending = null;
  const Lazy = lazy(loader);

  function Route(props) {
    return createElement(Loaded || Lazy, props);
  }
  Route.preload = () => {
    pending ||= loader().then((module) => {
      Loaded = module.default;
    });
    return pending;
  };
  return Route;
}

export const Login = lazyRoute(() => import('./pages/Login'));
export const Register = lazyRoute(() => import('./pages/Register'));
export const ThankYou = lazyRoute(() => import('./pages/ThankYou'));
export const NotFound = lazyRoute(() => import('./pages/NotFound'));
export const Pricing = lazyRoute(() => import('./pages/Pricing'));
export const AiResumeScreeningSoftware = lazyRoute(() => import('./pages/features/AiResumeScreeningSoftware'));
export const StarterPlan = lazyRoute(() => import('./pages/StarterPlan'));
export const AiHighVolumeHiringSoftware = lazyRoute(() => import('./pages/solutions/AiHighVolumeHiringSoftware'));
export const BlogIndex = lazyRoute(() => import('./pages/blog/BlogIndex'));
export const BlogPost = lazyRoute(() => import('./pages/blog/BlogPost'));
export const AboutUs = lazyRoute(() => import('./pages/company/AboutUs'));
export const ContactUs = lazyRoute(() => import('./pages/company/ContactUs'));
export const PrivacyPage = lazyRoute(() => import('./pages/legal/PrivacyPage'));
export const TermsPage = lazyRoute(() => import('./pages/legal/TermsPage'));
export const ForgotPassword = lazyRoute(() => import('./pages/ForgotPassword'));
export const ResetPassword = lazyRoute(() => import('./pages/ResetPassword'));
export const VerifyEmail = lazyRoute(() => import('./pages/VerifyEmail'));
export const AcceptInvite = lazyRoute(() => import('./pages/AcceptInvite'));

const BY_PATH = {
  '/login': Login,
  '/register': Register,
  '/thank-you': ThankYou,
  '/pricing': Pricing,
  '/features/ai-resume-screening-software': AiResumeScreeningSoftware,
  '/pricing/starter': StarterPlan,
  '/solutions/ai-high-volume-hiring-software': AiHighVolumeHiringSoftware,
  '/blog': BlogIndex,
  '/about-us': AboutUs,
  '/contact-us': ContactUs,
  [PRIVACY_PATH]: PrivacyPage,
  [TERMS_PATH]: TermsPage,
  '/forgot-password': ForgotPassword,
  '/reset-password': ResetPassword,
  '/verify-email': VerifyEmail,
  '/accept-invite': AcceptInvite,
};

/** Starts downloading the code for a URL's page; resolves when it is ready (never rejects, so a failed download cannot block start-up). */
export function preloadFor(pathname) {
  const key = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const page = BY_PATH[key] || (/^\/blog\/[^/]+$/.test(key) ? BlogPost : null);
  return page ? page.preload().catch(() => {}) : Promise.resolve();
}

/** Preloads a page as soon as someone shows intent to open it (hover, keyboard focus, touch), long before the click finishes. */
export function preloadOnLinkIntent() {
  const onIntent = (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!link || link.origin !== window.location.origin) return;
    preloadFor(link.pathname);
  };
  ['pointerover', 'focusin', 'touchstart'].forEach((type) => document.addEventListener(type, onIntent, { passive: true }));
}
