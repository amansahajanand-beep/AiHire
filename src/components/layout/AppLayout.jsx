import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AppSidebar from './AppSidebar';
import TopNavbar from './TopNavbar';
import BottomNav from './BottomNav';
import PlatformTour from '../tour/PlatformTour';
import { useAppDispatch } from '../../store/hooks';
import { fetchDashboardTotals, fetchScreeningOverview, fetchHiringPipeline } from '../../store/slices/dashboardSlice';
import { fetchJobs } from '../../store/slices/jobsSlice';
import { fetchCandidates } from '../../store/slices/candidatesSlice';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isDashboard = useLocation().pathname === '/dashboard';
  const dispatch = useAppDispatch();

  // Private dashboard pages must never be indexed: swap the robots meta for the whole authenticated shell,
  // and put the public value back on leave.
  useEffect(() => {
    let el = document.head.querySelector('meta[name="robots"]');
    const created = !el;
    if (created) {
      el = document.createElement('meta');
      el.setAttribute('name', 'robots');
      document.head.appendChild(el);
    }
    const previous = el.getAttribute('content');
    el.setAttribute('content', 'noindex, nofollow');
    return () => {
      if (created) el.remove();
      else el.setAttribute('content', previous);
    };
  }, []);

  // Warm the cache once when the authenticated shell mounts.
  useEffect(() => {
    dispatch(fetchDashboardTotals());
    dispatch(fetchScreeningOverview());
    dispatch(fetchHiringPipeline());
    dispatch(fetchJobs());
    dispatch(fetchCandidates());
  }, [dispatch]);

  return (
    <div className="app-fields min-h-screen bg-[#F2F2F5] overflow-x-clip">
      {/* First stop in the Tab order. Hidden until focused, then shown below the top bar (not over it). Moves focus to <main>,
          which scrolls the page's own scroll container, so it works with the nested scrolling layout. */}
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const main = document.getElementById('main-content');
          main?.focus();
          main?.scrollIntoView?.({ block: 'start' });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-[72px] lg:focus:left-[252px] lg:focus:top-[84px] focus:z-[100] focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2.5 focus:text-ui focus:font-semibold focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-indigo-300"
      >
        Skip to main content
      </a>
      <AppSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[236px] lg:pr-3 lg:py-3 lg:h-screen">
        <div className="relative lg:h-full lg:overflow-y-auto lg:[scrollbar-gutter:stable] bg-[#FBFBFC] lg:rounded-[22px] lg:border lg:border-slate-200/80 lg:shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <TopNavbar onMenuClick={() => setSidebarOpen(true)} />
          <main id="main-content" tabIndex={-1} className={`app-main scroll-mt-[72px] outline-none pt-6 pb-24 lg:pb-12 ${isDashboard ? 'px-0' : 'px-4 sm:px-6 lg:px-10'}`}>
            <div className={isDashboard ? 'mx-auto w-[90%] max-w-none' : 'mx-auto w-full max-w-[1240px]'}>
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      <BottomNav onMore={() => setSidebarOpen(true)} moreOpen={sidebarOpen} />
      <PlatformTour />
    </div>
  );
}
