import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicHeader from './PublicHeader';
import PublicFooter from './PublicFooter';

// The home-page spec includes the footer; set to false to hide it on the Home page.
const SHOW_FOOTER_ON_HOME = true;

export default function PublicLayout() {
  const { pathname, hash } = useLocation();
  // A new page opens at the top (links like /#faq keep scrolling to their section instead).
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  const showFooter = SHOW_FOOTER_ON_HOME || pathname !== '/';
  return (
    <div className="public-site min-h-screen bg-[#FBFBFD] text-slate-900 flex flex-col">
      {/* First stop in the Tab order. Hidden until focused, then shown just below the sticky header (not over the logo).
          Moves focus to <main> so the next Tab starts inside the page content. */}
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const main = document.getElementById('main-content');
          main?.focus();
          main?.scrollIntoView?.({ block: 'start' });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-[76px] focus:z-[100] focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-indigo-300"
      >
        Skip to main content
      </a>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 scroll-mt-[72px] outline-none">
        <Outlet />
      </main>
      {showFooter && <PublicFooter />}
    </div>
  );
}
