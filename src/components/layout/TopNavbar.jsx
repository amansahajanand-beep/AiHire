import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Gem, LogOut, Menu, Sparkles, UserRound } from 'lucide-react';
import NotificationBell from './NotificationBell';
import GlobalSearch from './GlobalSearch';
import { getStoredUser, setAuthSession } from '../../api/config';
import { fetchMe, logout } from '../../api/auth';
import useClickOutside from '../../hooks/useClickOutside';
import { useAppDispatch } from '../../store/hooks';
import { resetHiringData } from '../../store';
import { isPaidPlan } from '../../utils/planLimits';
import { getPlanInfo } from '../../utils/planInfo';
import Avatar from '../ui/Avatar';
import DashboardAccentLine from './DashboardAccentLine';

const PAGE_TITLES = [
  ['/dashboard', 'Dashboard'],
  ['/candidates/', 'Candidate'],
  ['/candidates', 'Candidates'],
  ['/jobs/create', 'Create Job'],
  ['/jobs/', 'Job'],
  ['/jobs', 'Jobs'],
  ['/resume-screening', 'Resume Screening'],
  ['/ai-analysis', 'AI Analysis'],
  ['/automation', 'Automation Solutions'],
  ['/hiring-activity', 'Hiring Activity'],
  ['/settings', 'Settings'],
];

// The top search box is only offered on the Dashboard (and AI Analysis). These sections, with their inner pages, do without it.
const NO_SEARCH_PREFIXES = ['/candidates', '/jobs', '/resume-screening', '/automation', '/hiring-activity', '/settings'];

export default function TopNavbar({ onMenuClick }) {
  const { pathname } = useLocation();
  const showSearch = !NO_SEARCH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  const pageTitle = (PAGE_TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix)) || [])[1] || 'Dashboard';
  const [storedUser, setStoredUser] = useState(getStoredUser);
  useEffect(() => {
    const sync = () => setStoredUser(getStoredUser());
    window.addEventListener('hireai:user-updated', sync);
    return () => window.removeEventListener('hireai:user-updated', sync);
  }, []);
  // Refresh the account once so the plan shown here is current (setAuthSession notifies the listener above).
  useEffect(() => {
    fetchMe().then((u) => setAuthSession({ user: u })).catch(() => {});
  }, []);
  // Profile menu: Profile Settings + Logout. Closes on an outside press, Escape, or choosing an entry.
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);
  const signOut = () => {
    setMenuOpen(false);
    logout(); // the existing logout: clears the token and the stored user
    resetHiringData(dispatch);
    window.dispatchEvent(new Event('hireai:user-updated'));
    navigate('/login');
  };
  const user = storedUser || { name: 'User', email: '', role: 'Admin' };
  // Only accounts without a purchased plan are offered the plans.
  const onPaidPlan = isPaidPlan(user.plan);
  const displayName = user.name || 'User';
  const role = user.role || 'Admin';

  return (
    <header className="sticky top-0 z-30 bg-[#FBFBFC]/90 backdrop-blur px-4 sm:px-6 lg:px-10 h-[60px] flex items-center gap-4 lg:rounded-t-[22px]">
      <button onClick={onMenuClick} className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg">
        <Menu className="w-5 h-5" />
      </button>

      <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-heading text-slate-900 shrink-0">
        {/* A button, not a link, so the browser doesn't show the address in its status bar on hover. */}
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          title="Go to Dashboard"
          className="truncate max-w-[160px] font-semibold rounded hover:text-indigo-700 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-indigo-500"
        >
          {user.company || 'Workspace'}
        </button>
        <ChevronRight className="w-4 h-4 text-slate-700" strokeWidth={2.4} />
        <span className="font-medium text-slate-900">{pageTitle}</span>
      </nav>

      <div className="flex-1 min-w-0 flex justify-end">
        {/* On phones the Upgrade Plan button (icon + text, 44px) takes the room the search field needs, so the field
            is hidden below 520px while that button is shown. Search stays on the Candidates and Jobs pages. */}
        {showSearch && (
          <div className={`w-full flex justify-end ${onPaidPlan ? '' : 'max-[519px]:hidden'}`}>
            <GlobalSearch />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {!onPaidPlan && (
          // A button that navigates (not a link) so the browser does not show the page URL in its status bar on hover.
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            aria-label="Upgrade Plan"
            data-upgrade-plan
            style={{ '--btn-rim': '#4527b8', '--btn-glow': 'rgba(107, 71, 230, 0.7)', backgroundImage: 'linear-gradient(135deg, #6B47E6 0%, #8B5CF6 55%, #A78BFA 100%)' }}
            className="see-plans-btn btn-grad-3d lg:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 sm:px-3.5 rounded-xl text-ui font-semibold whitespace-nowrap text-white transition-[transform,filter,box-shadow] hover:-translate-y-px active:translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
          >
            <Gem className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Upgrade Plan</span>
          </button>
        )}
        <NotificationBell />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Open profile menu"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          >
            <Avatar name={displayName} src={user.avatar} />
            <div className="hidden sm:block text-left">
              <p className="text-ui font-semibold text-slate-900">{displayName}</p>
              <p className="text-meta text-slate-500">{role}</p>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 hidden sm:block transition-transform duration-200 motion-reduce:transition-none ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuOpen && (
            <div role="menu" className="absolute right-0 top-full mt-1 w-[min(15rem,calc(100vw-2rem))] bg-white rounded-xl border border-slate-200 shadow-lg py-1 z-50">
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-ui font-medium text-slate-700 truncate">{displayName}</p>
                {user.email && <p className="text-meta text-slate-500 truncate">{user.email}</p>}
                {user.client_id && <p className="text-meta text-indigo-600 mt-1">{user.client_id}</p>}
                <p
                  data-plan-badge
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-meta font-semibold text-indigo-700"
                >
                  <Gem className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                  {getPlanInfo(user.plan).name} Plan
                </p>
              </div>
              <Link
                role="menuitem"
                to="/settings?section=profile"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 min-h-[44px] px-4 text-ui font-semibold text-slate-800 hover:bg-indigo-50/80 hover:text-indigo-700 focus:outline-none focus-visible:bg-indigo-50"
              >
                <UserRound className="w-4 h-4 text-slate-500" strokeWidth={1.8} aria-hidden="true" />
                Profile Settings
              </Link>
              {!getPlanInfo(user.plan).isTop && (
                <Link
                  role="menuitem"
                  to="/pricing"
                  data-upgrade-plan
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 min-h-[44px] px-4 text-ui font-semibold text-indigo-700 hover:bg-indigo-50/80 focus:outline-none focus-visible:bg-indigo-50"
                >
                  <Sparkles className="w-4 h-4 text-indigo-600" strokeWidth={2} aria-hidden="true" />
                  Upgrade Plan
                </Link>
              )}
              <div className="border-t border-slate-100" />
              {/* Same look and hover as the sidebar Logout button. */}
              <button
                role="menuitem"
                type="button"
                onClick={signOut}
                className="group/lo flex w-[calc(100%-1rem)] mx-2 my-2 items-center gap-2.5 min-h-[44px] px-3 rounded-xl text-left text-ui font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 transition-all duration-150 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 hover:shadow-[0_8px_18px_-8px_rgba(79,70,229,0.55)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <LogOut className="w-4 h-4 shrink-0 text-indigo-600 transition-colors group-hover/lo:text-white" strokeWidth={2} aria-hidden="true" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
      <DashboardAccentLine />
    </header>
  );
}
