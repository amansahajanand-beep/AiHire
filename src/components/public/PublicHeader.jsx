import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import { NAV } from '../../config/site';
import { logout } from '../../api/auth';
import { resetHiringData } from '../../store';
import { useAppDispatch } from '../../store/hooks';
import useAuthSession from '../../hooks/useAuthSession';
import Avatar from '../ui/Avatar';

const BASE_TOP_LINK =
  'nav-bounce inline-flex items-center gap-1 text-[13px] md:text-[14px] font-semibold text-slate-900 whitespace-nowrap';
const TOP_LINK =
  `${BASE_TOP_LINK} hover:text-indigo-700`;

function DesktopItem({ item, onHashClick, open, onToggle, onClose }) {
  if (!item.items) {
    if (item.soon || !item.to) {
      return <span className={`${BASE_TOP_LINK} h-20 cursor-default hover:text-indigo-700`}>{item.label}</span>;
    }
    return <Link to={item.to} onClick={(e) => onHashClick(item.to, e)} className={`${TOP_LINK} h-20`}>{item.label}</Link>;
  }

  const hasLiveItems = item.items.some((sub) => !sub.soon);
  if (!hasLiveItems) {
    return <span className={`${BASE_TOP_LINK} h-20 cursor-default hover:text-indigo-700`}>{item.label}</span>;
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={onToggle}
        className={`${TOP_LINK} h-20 ${open ? 'text-indigo-700' : ''}`}
      >
        {item.label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`${open ? 'visible opacity-100' : 'invisible opacity-0'} transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full`}>
        <div className="w-[260px] rounded-xl border border-violet-200 bg-[#F5F2FF] p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.32)] ring-1 ring-violet-200/70">
          {item.items.map((sub) => (
            sub.soon || !sub.to ? (
              <span
                key={sub.label}
                className="block rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 cursor-default"
              >
                {sub.label}
              </span>
            ) : (
              <Link
                key={sub.to}
                to={sub.to}
                onClick={(e) => { onHashClick(sub.to, e); onClose(); }}
                className="bounce-link block rounded-lg px-3 py-2 text-[13px] font-medium text-slate-900 transition-colors hover:bg-indigo-100 hover:text-indigo-900"
              >
                {sub.label}
              </Link>
            )
          ))}
        </div>
      </div>
    </div>
  );
}

function MobileItem({ item, onNavigate, onHashClick }) {
  const [open, setOpen] = useState(false);
  if (!item.items) {
    if (item.soon || !item.to) {
      return (
        <span className="block px-1 py-3 text-[14px] font-semibold text-slate-800 border-b border-slate-100 cursor-default">
          {item.label}
        </span>
      );
    }
    return (
      <Link to={item.to} onClick={(e) => { onHashClick(item.to, e); onNavigate(); }} className="block px-1 py-3 text-[14px] font-semibold text-slate-800 border-b border-slate-100">
        {item.label}
      </Link>
    );
  }

  const hasLiveItems = item.items.some((sub) => !sub.soon);
  if (!hasLiveItems) {
    return (
      <span className="block px-1 py-3 text-[14px] font-semibold text-slate-800 border-b border-slate-100 cursor-default">
        {item.label}
      </span>
    );
  }

  return (
    <div className="border-b border-slate-100">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-1 py-3 text-[14px] font-semibold text-slate-800"
      >
        {item.label}
        <ChevronDown className={`w-4 h-4 text-slate-700 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="pb-2 pl-3">
          {item.items.map((sub) => (
            sub.soon || !sub.to ? (
              <span key={sub.label} className="block py-2 text-[13px] font-medium text-slate-800 cursor-default">
                {sub.label}
              </span>
            ) : (
              <Link key={sub.to} to={sub.to} onClick={(e) => { onHashClick(sub.to, e); onNavigate(); }} className="block py-2 text-[13px] font-medium text-slate-800 hover:text-indigo-700">
                {sub.label}
              </Link>
            )
          ))}
        </div>
      )}
    </div>
  );
}

/** Avatar button with a small dropdown (Account Settings, Sign Out), so Sign Out is not sitting in the header. */
function ProfileMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const item = 'flex w-full items-center px-3.5 py-2 text-left text-[13.5px] font-semibold text-slate-800 hover:bg-indigo-50/80 hover:text-indigo-700';
  return (
    <div ref={wrapRef} className="relative hidden sm:block">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        <Avatar name={user?.name} src={user?.avatar} size="w-8 h-8" textClass="text-[11px]" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-[0_16px_40px_-12px_rgba(18,18,28,0.25)]">
          <div className="border-b border-slate-100 px-3.5 pb-2 pt-1">
            <p className="truncate text-[13px] font-bold text-slate-900">{user?.name || 'Account'}</p>
            {user?.email && <p className="truncate text-[11.5px] text-slate-500">{user.email}</p>}
          </div>
          <Link role="menuitem" to="/settings" onClick={() => setOpen(false)} className={item}>Account Settings</Link>
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onSignOut(); }} className={item}>Sign Out</button>
        </div>
      )}
    </div>
  );
}

export default function PublicHeader() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAuthSession();
  const signOut = () => {
    logout();
    resetHiringData(dispatch);
    window.dispatchEvent(new Event('hireai:user-updated'));
    navigate('/login');
  };
  // The menu is "open for" the route it was opened on, so any navigation closes it without an effect.
  const routeKey = `${pathname}${hash}`;
  const [openFor, setOpenFor] = useState(null);
  const mobileOpen = openFor === routeKey;
  const setMobileOpen = (next) => setOpenFor((cur) => ((typeof next === 'function' ? next(cur === routeKey) : next) ? routeKey : null));
  // Same idea for the desktop dropdowns: one open at a time, remembered with the route it was opened on, so
  // navigating to another page closes it. Click toggles it; a press outside the nav or Escape closes it.
  const [dropdownKey, setDropdownKey] = useState(null);
  const openDropdown = dropdownKey?.startsWith(`${routeKey}::`) ? dropdownKey.slice(routeKey.length + 2) : null;
  const toggleDropdown = (label) => setDropdownKey(openDropdown === label ? null : `${routeKey}::${label}`);
  const closeDropdown = () => setDropdownKey(null);
  const desktopNavRef = useRef(null);
  useEffect(() => {
    if (!openDropdown) return undefined;
    const onPointerDown = (ev) => {
      if (!desktopNavRef.current?.contains(ev.target)) setDropdownKey(null);
    };
    const onKeyDown = (ev) => {
      if (ev.key !== 'Escape') return;
      setDropdownKey(null);
      desktopNavRef.current?.querySelector('button[aria-expanded="true"]')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openDropdown]);
  const menuRef = useRef(null);
  const toggleRef = useRef(null);
  // While the mobile menu is open: a press outside it (and outside its toggle button) or the Escape key closes it.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onPointerDown = (ev) => {
      if (menuRef.current?.contains(ev.target) || toggleRef.current?.contains(ev.target)) return;
      setOpenFor(null);
    };
    const onKeyDown = (ev) => {
      if (ev.key !== 'Escape') return;
      setOpenFor(null);
      toggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);
  // Clicking the link of the page you are already on loads it afresh, from the top.
  const reloadIfCurrent = (to, e) => {
    if (to !== pathname || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // those open a new tab or window
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'instant' });
    window.location.reload();
  };
  const handleHashClick = (to, e) => {
    reloadIfCurrent(to, e);
    if (!to?.startsWith('/#')) return;
    const targetHash = to.slice(1);
    if (pathname === '/' && hash === targetHash) {
      const id = decodeURIComponent(targetHash.slice(1));
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasNav = NAV.length > 0;

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200 bg-white backdrop-blur-md">
        <div className="w-[94%] xl:w-[72%] max-w-[1120px] mx-auto h-16 lg:h-20 flex items-center justify-between lg:grid lg:grid-cols-[1fr_auto_1fr] gap-2 sm:gap-3 md:gap-4 min-w-0">
          <Link to="/" onClick={(e) => reloadIfCurrent('/', e)} className="flex min-h-11 items-center shrink-0 lg:justify-self-start" aria-label="HireScop home">
            <img src="/assets/logo.webp" alt="HireScop" width="400" height="122" className="h-6 min-[360px]:h-[33px] min-[400px]:h-[37px] sm:h-[41px] lg:h-[60px] w-auto max-w-[140px] sm:max-w-[190px] lg:max-w-[240px] object-contain" />
          </Link>

          {hasNav ? (
            <nav ref={desktopNavRef} className="hidden lg:flex items-center justify-center gap-4 xl:gap-6 lg:justify-self-center min-w-0" aria-label="Main">
              {NAV.map((item) => (
                <DesktopItem
                  key={item.label}
                  item={item}
                  onHashClick={handleHashClick}
                  open={openDropdown === item.label}
                  onToggle={() => toggleDropdown(item.label)}
                  onClose={closeDropdown}
                />
              ))}
            </nav>
          ) : (
            <div className="hidden lg:block" aria-hidden />
          )}

          <div className="flex items-center gap-1 min-[340px]:gap-2.5 sm:gap-3 lg:gap-4 shrink-0 lg:justify-self-end">
            {user ? (
            <>
            <ProfileMenu user={user} onSignOut={signOut} />
            <Link
              to="/dashboard"
              className="btn-3d btn-dark-3d inline-flex items-center gap-1.5 h-11 lg:h-9 px-3 sm:px-4 rounded-lg bg-[#12121C] text-white text-[13px] sm:text-[13.5px] font-semibold whitespace-nowrap"
            >
              Dashboard <ArrowRight className="hidden min-[400px]:inline w-3.5 h-3.5" />
            </Link>
            </>
            ) : (
            <>
            <Link
              to="/login"
              onClick={(e) => reloadIfCurrent('/login', e)}
              className="nav-bounce inline-flex items-center justify-center h-11 lg:h-9 px-2 sm:px-3.5 rounded-lg text-[13px] sm:text-[14px] font-semibold text-slate-900 whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-indigo-50/80 hover:text-indigo-700 hover:shadow-[0_6px_16px_-8px_rgba(107,71,230,0.35)] active:translate-y-0 active:scale-[0.98]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={(e) => reloadIfCurrent('/register', e)}
              className="btn-3d btn-dark-3d inline-flex items-center gap-1.5 h-11 lg:h-9 px-2.5 min-[340px]:px-3 sm:px-4 rounded-lg bg-[#12121C] text-white text-[13px] sm:text-[13.5px] font-semibold whitespace-nowrap"
            >
              Get Started <ArrowRight className="hidden min-[400px]:inline w-3.5 h-3.5" />
            </Link>
            </>
            )}
            <button
              ref={toggleRef}
              type="button"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden w-11 h-11 inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-800 transition-all duration-200 hover:bg-slate-50 active:scale-95"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav ref={menuRef} className="lg:hidden border-t border-slate-200/70 bg-white max-h-[calc(100vh-4rem)] overflow-y-auto" aria-label="Mobile">
            <div className="w-[94%] mx-auto py-2">
              {NAV.map((item) => <MobileItem key={item.label} item={item} onNavigate={() => setMobileOpen(false)} onHashClick={handleHashClick} />)}
              {user ? (
                <>
              <Link
                to="/settings"
                onClick={() => setMobileOpen(false)}
                className="block sm:hidden px-1 py-3 text-[14px] font-semibold text-slate-800 border-b border-slate-100"
              >
                Account Settings
              </Link>
              <button
                type="button"
                onClick={() => { setMobileOpen(false); signOut(); }}
                className="mt-1 inline-flex sm:hidden items-center justify-center w-full h-11 rounded-xl border border-slate-200 bg-white text-[14px] font-semibold text-slate-800 btn-3d btn-secondary-3d hover:text-indigo-700"
              >
                Sign Out
              </button>
                </>
              ) : null}
            </div>
          </nav>
        )}
      </header>
      {/* the header is fixed, so reserve its height in the page flow */}
      <div className="h-16 lg:h-20" aria-hidden />
    </>
  );
}
