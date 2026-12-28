import { useEffect, useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Briefcase, FileSearch, Bot, Activity,
  Settings, HelpCircle, LogOut, X, Sparkles,
} from 'lucide-react';
import { logout, getCurrentUser, fetchMe } from '../../api/auth';
import { getStoredUser } from '../../api/config';
import { getPlanInfo } from '../../utils/planInfo';
import useAdvancedIntelligenceGate from '../../hooks/useAdvancedIntelligenceGate';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { resetHiringData } from '../../store';

const sections = [
  {
    label: 'Hiring',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/jobs', label: 'Jobs', icon: Briefcase, count: 'jobs' },
      { to: '/candidates', label: 'Candidates', icon: Users, count: 'candidates' },
    ],
  },
  {
    label: 'AI Workflows',
    items: [
      { to: '/resume-screening', label: 'Resume Screening', icon: FileSearch },
      { to: '/automation', label: 'Automation Solutions', icon: Bot },
      { to: '/hiring-activity', label: 'Hiring Activity', icon: Activity },
    ],
  },
];

const bottomItems = [
  { to: '/settings', label: 'Settings', icon: Settings, activeLink: true },
  { to: '/contact-us', label: 'Help & Support', icon: HelpCircle, activeLink: false },
];

// The badge counts come from the full jobs and candidates lists, and the candidates request is the slowest call on a
// fresh page load. Keep the last known counts for this signed-in user for the tab session, so the badges show at once
// and are replaced by the live numbers as soon as the lists arrive.
const COUNTS_KEY = 'hirescop.nav-counts';
const countsUserId = () => getCurrentUser()?.id ?? null;
function readCachedCounts() {
  try {
    const c = JSON.parse(sessionStorage.getItem(COUNTS_KEY) || 'null');
    const uid = countsUserId();
    return c && uid != null && c.uid === uid ? c : null;
  } catch {
    return null;
  }
}

// Menu entries are buttons that navigate, not links, so the browser never shows a page address on hover.
function NavButton({ to, onClick, className, children, activeLink = true, ...rest }) {
  const navigate = useNavigate();
  const match = useMatch({ path: to.split('?')[0], end: false });
  const isActive = activeLink && Boolean(match);
  return (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      onClick={() => { onClick?.(); navigate(to); }}
      className={`cursor-pointer text-left ${typeof className === 'function' ? className({ isActive }) : className}`}
      {...rest}
    >
      {typeof children === 'function' ? children({ isActive }) : children}
    </button>
  );
}

export default function AppSidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const liveJobs = useAppSelector((s) => s.jobs.items.length);
  // "Loaded" stays true while a list is refreshing (it keeps its rows), so the badge never drops back to an old cached
  // number during the repeated refreshes of a bulk screening.
  const jobsLoaded = useAppSelector((s) => s.jobs.status === 'succeeded' || s.jobs.items.length > 0);
  const candidateList = useAppSelector((s) => s.candidates.lists['all::all']);
  const liveCandidates = candidateList?.items?.length ?? 0;
  const candidatesLoaded = candidateList?.status === 'succeeded' || liveCandidates > 0;
  const [cached] = useState(readCachedCounts);
  const jobCount = jobsLoaded ? liveJobs : cached?.jobs ?? liveJobs;
  const candidateCount = candidatesLoaded ? liveCandidates : cached?.candidates ?? liveCandidates;
  const counts = { jobs: jobCount, candidates: candidateCount };

  // Free plan accounts get an "Upgrade Plan" shortcut, shown only while the sidebar is on screen (1024px and up; below that the top bar has it). The plan comes from the account (refreshed from /api/auth/me),
  // so it disappears as soon as a paid plan is active.
  const [account, setAccount] = useState(getStoredUser);
  useEffect(() => {
    let alive = true;
    fetchMe().then((u) => { if (alive && u) setAccount(u); }).catch(() => {});
    const onUser = () => setAccount(getStoredUser());
    window.addEventListener('hireai:user-updated', onUser);
    return () => {
      alive = false;
      window.removeEventListener('hireai:user-updated', onUser);
    };
  }, []);
  const isFreePlan = getPlanInfo(account?.plan).isFree;
  // Paid plans without the Advanced Intelligence add-on get a shortcut to Subscription & Billing.
  const gate = useAdvancedIntelligenceGate();
  const showBuyAdvanced = ['starter', 'growth', 'enterprise'].includes(gate.planId) && gate.showPremiumBadge;
  // Free, and Starter or Growth that already bought the add-on, get "Upgrade Plan" in the same place.
  const showUpgradePlan = isFreePlan || (['starter', 'growth'].includes(gate.planId) && gate.advancedActive);

  useEffect(() => {
    const uid = countsUserId();
    if (uid == null || !jobsLoaded || !candidatesLoaded) return;
    try {
      sessionStorage.setItem(COUNTS_KEY, JSON.stringify({ uid, jobs: liveJobs, candidates: liveCandidates }));
    } catch {
      /* storage unavailable: the badges just wait for the live numbers */
    }
  }, [jobsLoaded, candidatesLoaded, liveJobs, liveCandidates]);

  const linkClass = ({ isActive }) =>
    `group flex items-center gap-2.5 pl-7 pr-2.5 py-2 rounded-xl text-ui transition-colors ${isActive ? 'font-bold' : 'font-medium'} ${
      isActive
        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(18,18,28,0.08),0_0_0_1px_rgba(18,18,28,0.04)]'
        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
    }`;

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed top-0 left-0 z-50 h-full w-[236px] bg-[#F2F2F5] transform transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full px-3 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2 px-1.5">
            <NavButton to="/dashboard" activeLink={false} aria-label="HireScop dashboard" className="inline-flex min-w-0">
              <img
                src="/assets/logo.webp" width="400" height="122"
                alt="HireScop"
                className="h-10 w-auto max-w-[170px] object-contain object-left"
              />
            </NavButton>
            {onClose && (
              <button onClick={onClose} className="tap-target lg:hidden p-1 text-slate-400 hover:text-slate-700 shrink-0">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <nav className="mt-7 flex-1 overflow-y-auto space-y-5">
            {sections.map((section) => (
              <div key={section.label}>
                <p className="eyebrow px-2.5 mb-1.5">{section.label}</p>
                <div className="space-y-0.5">
                  {section.items.map(({ to, label, icon: Icon, count }) => (
                    <NavButton key={to} to={to} className={(state) => `${linkClass(state)} w-full`} onClick={onClose}>
                      {({ isActive }) => (
                        <>
                          <Icon className={`w-[17px] h-[17px] shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-500'}`} strokeWidth={1.8} />
                          <span className="flex-1 min-w-0 leading-tight">{label}</span>
                          {count && counts[count] > 0 && (
                            <span className="text-meta font-medium text-slate-500 bg-slate-200/70 rounded-md px-1.5 py-px tabular-nums">
                              {counts[count]}
                            </span>
                          )}
                        </>
                      )}
                    </NavButton>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          {showBuyAdvanced && (
            <NavButton
              activeLink={false}
              to="/settings?section=billing&highlight=advanced-intelligence"
              onClick={onClose}
              data-buy-advanced
              style={{ '--btn-rim': '#4527b8', '--btn-glow': 'rgba(107, 71, 230, 0.7)', backgroundImage: 'linear-gradient(135deg, #6B47E6 0%, #8B5CF6 55%, #A78BFA 100%)' }}
              className="see-plans-btn btn-grad-3d mb-2 hidden h-10 w-full lg:flex items-center justify-center gap-2 rounded-xl text-ui font-semibold text-white transition-[transform,filter,box-shadow] hover:-translate-y-px active:translate-y-0"
            >
              <Sparkles className="h-[15px] w-[15px] shrink-0" strokeWidth={2} />
              <span>Buy Advanced Intelligence</span>
            </NavButton>
          )}

          {showUpgradePlan && (
            <NavButton
              activeLink={false}
              to="/pricing"
              onClick={onClose}
              data-upgrade-plan
              style={{ '--btn-rim': '#4527b8', '--btn-glow': 'rgba(107, 71, 230, 0.7)', backgroundImage: 'linear-gradient(135deg, #6B47E6 0%, #8B5CF6 55%, #A78BFA 100%)' }}
              className="see-plans-btn btn-grad-3d mb-2 hidden h-10 w-full lg:flex items-center justify-center gap-2 rounded-xl text-ui font-semibold text-white transition-[transform,filter,box-shadow] hover:-translate-y-px active:translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              <Sparkles className="h-[15px] w-[15px] shrink-0" strokeWidth={2} />
              <span>Upgrade Plan</span>
            </NavButton>
          )}

          <button
            onClick={() => {
              onClose?.();
              navigate('/resume-screening');
            }}
            className="group/ai w-full text-left cursor-pointer rounded-xl bg-white border border-slate-200/80 p-3 mb-2 shadow-[0_1px_2px_rgba(18,18,28,0.04)] card-interactive hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F2F2F5] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100"
          >
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-indigo-50 flex items-center justify-center text-meta transition-colors duration-200 group-hover/ai:bg-indigo-100 group-hover/ai:text-indigo-700">✦</span>
              <p className="text-ui font-semibold text-slate-900 flex-1 transition-colors duration-200 group-hover/ai:text-indigo-700">AI screening ready</p>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            </div>
            <p className="text-meta text-slate-500 mt-1.5">
              AI-generated results may be inaccurate. Please verify before making hiring decisions.
            </p>
          </button>


          <div className="border-t border-slate-200/80 pt-2 space-y-0.5">
            {bottomItems.map(({ to, label, icon: Icon, activeLink }) => (
              <NavButton key={label} to={to} activeLink={activeLink} className={(state) => `${linkClass(state)} w-full`} onClick={onClose}>
                <Icon className="w-[17px] h-[17px] shrink-0 text-slate-500" strokeWidth={1.8} />
                <span>{label}</span>
              </NavButton>
            ))}
            <button
              onClick={() => {
                logout();
                try { sessionStorage.removeItem(COUNTS_KEY); } catch { /* ignore */ }
                resetHiringData(dispatch);
                navigate('/login');
              }}
              className="group/lo flex items-center gap-2.5 px-2.5 py-2 mt-1 rounded-xl text-ui font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 hover:shadow-[0_8px_18px_-8px_rgba(79,70,229,0.55)] active:scale-[0.98] transition-all duration-200 w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F2F2F5] motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <LogOut className="w-[17px] h-[17px] shrink-0 text-indigo-600 transition-colors group-hover/lo:text-white" strokeWidth={2} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
