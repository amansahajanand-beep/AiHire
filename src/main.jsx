import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { store } from './store';
import { syncTitleWithUrl } from './config/routeTitles';
import { preloadFor, preloadOnLinkIntent } from './lazyPages';

// A tab left open across a new build still asks for the old page files, which no longer exist, so moving to another page
// failed until the user refreshed. Do that refresh for them: once (never in a loop), and not while offline.
window.addEventListener('vite:preloadError', () => {
  const key = 'hirescop.stale-reload';
  if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(key) || 0) < 10000) return;
  sessionStorage.setItem(key, String(Date.now()));
  window.location.reload();
});

syncTitleWithUrl();
preloadOnLinkIntent();

const start = () =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <Provider store={store}>
          <App />
        </Provider>
      </ErrorBoundary>
    </StrictMode>
  );

// Fetch the current page's code first (home page: nothing to wait for), so a pre-rendered page is never replaced by a blank screen.
// Pre-rendered pages listed here keep their HTML until the browser has recorded its first Largest Contentful Paint. React replaces
// the pre-rendered page when it starts, and if that happens before the browser has recorded the heading as painted, the heading only
// counts after the JavaScript has run (a mobile LCP of about 3.5 s instead of about 1 s). Waiting for that one entry costs ~100 ms.
const LCP_FIRST_PATHS = ['/features/ai-resume-screening-software'];
const afterFirstLcp = () => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (!LCP_FIRST_PATHS.includes(path) || !document.getElementById('root').hasChildNodes()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { clearTimeout(timer); resolve(); };
    const timer = setTimeout(done, 4000); // never hold the page back if the browser does not report an entry (slow connection, hidden tab)
    try {
      const po = new PerformanceObserver(() => { po.disconnect(); done(); });
      po.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch { done(); }
  });
};

// A page file that fails to download must not stop the app from starting.
preloadFor(window.location.pathname).catch(() => {}).then(afterFirstLcp).then(start);
