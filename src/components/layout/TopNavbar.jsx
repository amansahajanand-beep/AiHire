import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Gem, Menu } from 'lucide-react';
import NotificationBell from './NotificationBell';
import GlobalSearch from './GlobalSearch';
import { getStoredUser, setAuthSession } from '../../api/config';
import { fetchMe } from '../../api/auth';
import { isPaidPlan } from '../../utils/planLimits';
import Avatar from '../ui/Avatar';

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

export default function TopNavbar({ onMenuClick }) {
  const { pathname } = useLocation();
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

      <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-[15px] text-slate-900 shrink-0">
        <span className="truncate max-w-[160px] font-semibold">{user.company || 'Workspace'}</span>
        <ChevronRight className="w-4 h-4 text-slate-700" strokeWidth={2.4} />
        <span className="font-medium text-slate-900">{pageTitle}</span>
      </nav>

      <div className="flex-1 min-w-0 flex justify-end">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {!onPaidPlan && (
          <Link
            to="/pricing"
            aria-label="See plans"
            style={{ '--btn-rim': '#4527b8', '--btn-glow': 'rgba(107, 71, 230, 0.7)', backgroundImage: 'linear-gradient(135deg, #6B47E6 0%, #8B5CF6 55%, #A78BFA 100%)' }}
            className="see-plans-btn btn-grad-3d inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-xl text-[13px] font-semibold text-white transition-[transform,filter,box-shadow] hover:-translate-y-px active:translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2"
          >
            <Gem className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">See plans</span>
          </Link>
        )}
        <NotificationBell />

        <Link
          to="/settings?section=profile"
          aria-label="Open profile settings"
          title="Profile settings"
          className="flex items-center gap-2.5 pl-1 pr-2 py-1 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <Avatar name={displayName} src={user.avatar} />
          <div className="hidden sm:block text-left">
            <p className="text-[13px] font-semibold text-slate-900 leading-tight">{displayName}</p>
            <p className="text-[11px] text-slate-500">{role}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:block" />
        </Link>
      </div>
    </header>
  );
}
