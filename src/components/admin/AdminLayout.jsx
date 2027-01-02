import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, CreditCard, History, Newspaper, Settings, LogOut, Menu, X, ArrowLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { logout, getCurrentUser } from '../../api/auth';
import { useAppDispatch } from '../../store/hooks';
import { resetHiringData } from '../../store';
import useClickOutside from '../../hooks/useClickOutside';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { PRIVATE_DESCRIPTION, titleForPath } from '../../config/routeTitles';
import Avatar from '../ui/Avatar';
import DashboardAccentLine from '../layout/DashboardAccentLine';

const NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/admin/sessions', label: 'Login Activity', icon: History },
  { to: '/admin/blog', label: 'Blog', icon: Newspaper },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

// Same look as the product's own sidebar (AppSidebar): light panel, white active pill with a violet icon.
const linkCls = ({ isActive }) =>
  `group flex items-center gap-2.5 px-3 py-2 rounded-xl text-ui font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
    isActive
      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(18,18,28,0.08),0_0_0_1px_rgba(18,18,28,0.04)]'
      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
  }`;

const iconCls = (active) => `w-[17px] h-[17px] shrink-0 ${active ? 'text-indigo-600' : 'text-slate-500'}`;

function Logo({ onClick, small = false }) {
  return (
    <Link to="/admin" onClick={onClick} aria-label="HireScop admin overview" className="inline-flex min-w-0 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">
      <img src="/assets/logo.webp" alt="HireScop" width="400" height="122" className={`${small ? 'h-7 sm:h-10' : 'h-10'} w-auto max-w-[170px] object-contain object-left`} />
    </Link>
  );
}

function SidebarBody({ onNavigate, onClose, onSignOut }) {
  return (
    <div className="flex h-full flex-col px-3 pb-3 pt-4">
      <div className="flex items-center justify-between gap-2 px-1.5">
        <Logo onClick={onNavigate} />
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close menu" className="tap-target shrink-0 rounded-lg p-1 text-slate-400 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 lg:hidden">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav aria-label="Admin" className="mt-7 flex-1 space-y-0.5 overflow-y-auto">
        <p className="eyebrow mb-1.5 px-2.5">Admin</p>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={linkCls} onClick={onNavigate}>
            {({ isActive }) => (
              <>
                <Icon className={iconCls(isActive)} strokeWidth={1.8} aria-hidden="true" />
                <span className="flex-1 leading-tight">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-slate-200/80 pt-2">
        <Link to="/dashboard" onClick={onNavigate} className={linkCls({ isActive: false })}>
          <ArrowLeft className={iconCls(false)} strokeWidth={1.8} aria-hidden="true" />
          <span>Back to app</span>
        </Link>
        <button
          type="button"
          onClick={onSignOut}
          className="group/lo mt-1 flex w-full items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-ui font-semibold text-indigo-700 transition-colors hover:border-indigo-600 hover:bg-indigo-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          <LogOut className="h-[17px] w-[17px] shrink-0 text-indigo-600 transition-colors group-hover/lo:text-white" strokeWidth={2} aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  useDocumentMeta({ title: titleForPath(location.pathname), description: PRIVATE_DESCRIPTION }); // here, not in AdminRoute: the preview of a blog post has its own
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [account, setAccount] = useState(() => getCurrentUser() || {});
  useEffect(() => {
    const sync = () => setAccount(getCurrentUser() || {});
    window.addEventListener('hireai:user-updated', sync);
    return () => window.removeEventListener('hireai:user-updated', sync);
  }, []);
  const user = account;
  const name = user.name || 'Admin';
  const pageTitle = (NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))) || {}).label || 'Overview';

  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);
  useEffect(() => { setOpen(false); setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open && !menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); setMenuOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, menuOpen]);

  const signOut = () => {
    logout();
    resetHiringData(dispatch);
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F2F2F5]">
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside
        aria-label="Admin menu"
        className={`fixed left-0 top-0 z-50 h-full w-[236px] transform bg-[#F2F2F5] transition-transform duration-200 motion-reduce:transition-none lg:translate-x-0 ${open ? 'translate-x-0 shadow-xl' : '-translate-x-full'}`}
      >
        <SidebarBody onNavigate={() => setOpen(false)} onClose={() => setOpen(false)} onSignOut={signOut} />
      </aside>

      <div className="lg:h-screen lg:py-3 lg:pl-[236px] lg:pr-3">
        <div className="relative bg-[#FBFBFC] lg:h-full lg:overflow-y-auto lg:rounded-[22px] lg:border lg:border-slate-200/80 lg:shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <header className="sticky top-0 z-30 flex h-[60px] items-center gap-2 sm:gap-3 bg-[#FBFBFC]/90 px-4 backdrop-blur sm:px-6 lg:rounded-t-[22px] lg:px-10">
            <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="tap-target -ml-2 shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div className="shrink-0 lg:hidden"><Logo small /></div>
            {/* Same breadcrumb as the app's top bar ("Workspace > Page"): Admin Panel > current page. */}
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-ui text-slate-900 sm:text-heading">
              <button type="button" onClick={() => navigate('/admin')} title="Go to Overview" className="shrink-0 whitespace-nowrap rounded font-semibold hover:text-indigo-700 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-indigo-500">Admin Panel</button>
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-700 min-[420px]:block" strokeWidth={2.4} aria-hidden="true" />
              <span className="hidden min-w-0 truncate font-medium min-[420px]:block">{pageTitle}</span>
            </nav>
            <div className="min-w-0 flex-1" />
            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Open admin menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                <Avatar name={name} src={user.avatar} />
                <div className="hidden text-left sm:block">
                  <p className="text-ui font-semibold text-slate-900">{name}</p>
                  <p className="text-meta text-slate-500">Super Admin</p>
                </div>
                <ChevronDown className={`hidden h-4 w-4 text-slate-400 transition-transform duration-200 motion-reduce:transition-none sm:block ${menuOpen ? 'rotate-180' : ''}`} />
              </button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-[min(15rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="truncate text-ui font-medium text-slate-700">{name}</p>
                    {user.email && <p className="truncate text-meta text-slate-500" title={user.email}>{user.email}</p>}
                  </div>
                  <Link role="menuitem" to="/dashboard" className="flex items-center gap-2.5 px-4 py-2.5 text-ui text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50">
                    <ArrowLeft className="h-4 w-4 text-slate-500" aria-hidden="true" /> Back to app
                  </Link>
                  <button type="button" role="menuitem" onClick={signOut} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-ui text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50">
                    <LogOut className="h-4 w-4 text-slate-500" aria-hidden="true" /> Sign out
                  </button>
                </div>
              )}
            </div>
            <DashboardAccentLine />
          </header>
          <main id="main-content" className="app-main min-w-0 px-4 pb-12 pt-6 sm:px-6 lg:px-10">
            <div className="mx-auto w-full max-w-[1240px]"><Outlet /></div>
          </main>
        </div>
      </div>
    </div>
  );
}
