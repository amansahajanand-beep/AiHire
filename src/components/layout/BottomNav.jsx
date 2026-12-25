import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, Briefcase, FileSearch, MoreHorizontal } from 'lucide-react';

const items = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/candidates', label: 'Candidates', icon: Users },
  { to: '/resume-screening', label: 'Screening', icon: FileSearch },
];

// Pages that live in the "More" drawer (the same menu as the desktop sidebar), so More shows as active on them.
const MORE_PREFIXES = ['/automation', '/hiring-activity', '/settings', '/ai-analysis'];

const cell =
  'flex flex-col items-center justify-center gap-0.5 min-w-0 h-full px-0.5 text-meta leading-none tracking-tight transition-colors focus-visible:outline-offset-[-3px]';

function Tab({ active, icon: Icon, label }) {
  return (
    <>
      <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? 'bg-indigo-50' : ''}`}>
        <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
      </span>
      <span className={`max-w-full truncate ${active ? 'font-bold' : 'font-medium'}`}>{label}</span>
    </>
  );
}

export default function BottomNav({ onMore, moreOpen = false }) {
  const { pathname } = useLocation();
  const moreActive = moreOpen || MORE_PREFIXES.some((p) => pathname.startsWith(p));

  return (
    <nav aria-label="Main" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 safe-area-pb">
      <div className="grid grid-cols-5 h-16">
        {items.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `${cell} ${isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {({ isActive }) => <Tab active={isActive} icon={icon} label={label} />}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onMore}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={`${cell} ${moreActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
        >
          <Tab active={moreActive} icon={MoreHorizontal} label="More" />
        </button>
      </div>
    </nav>
  );
}
