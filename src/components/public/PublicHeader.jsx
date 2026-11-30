import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import logo from '../../assets/logo.png';
import { NAV } from '../../config/site';

const TOP_LINK =
  'bounce-link inline-flex items-center gap-1 text-[13px] md:text-[14px] font-semibold text-slate-700 hover:text-indigo-700 transition-colors';

function DesktopItem({ item }) {
  if (!item.items) {
    return <Link to={item.to} className={`${TOP_LINK} h-16`}>{item.label}</Link>;
  }
  return (
    <div className="relative group">
      <button type="button" className={`${TOP_LINK} h-16 group-hover:text-indigo-700 group-focus-within:text-indigo-700`}>
        {item.label}
        <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" />
      </button>
      <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute left-0 top-full">
        <div className="w-[260px] rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(18,18,28,0.3)]">
          {item.items.map((sub) => (
            <Link
              key={sub.to}
              to={sub.to}
              className="bounce-link block rounded-lg px-3 py-2 text-[13px] font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {sub.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function MobileItem({ item, onNavigate }) {
  const [open, setOpen] = useState(false);
  if (!item.items) {
    return (
      <Link to={item.to} onClick={onNavigate} className="block px-1 py-3 text-[14px] font-semibold text-slate-800 border-b border-slate-100">
        {item.label}
      </Link>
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
        <ChevronDown className={`w-4 h-4 text-slate-600 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="pb-2 pl-3">
          {item.items.map((sub) => (
            <Link key={sub.to} to={sub.to} onClick={onNavigate} className="block py-2 text-[13px] font-medium text-slate-700 hover:text-indigo-700">
              {sub.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PublicHeader() {
  const { pathname, hash } = useLocation();
  // The menu is "open for" the route it was opened on, so any navigation closes it without an effect.
  const routeKey = `${pathname}${hash}`;
  const [openFor, setOpenFor] = useState(null);
  const mobileOpen = openFor === routeKey;
  const setMobileOpen = (next) => setOpenFor((cur) => ((typeof next === 'function' ? next(cur === routeKey) : next) ? routeKey : null));

  const groups = NAV.filter((i) => i.items);
  const flat = NAV.filter((i) => !i.items);
  const hasGroups = groups.length > 0;

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
        <div className="w-[94%] xl:w-[72%] max-w-[1120px] mx-auto h-16 flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-8 min-w-0">
            <Link to="/" className="flex items-center shrink-0" aria-label="HireScop home">
              <img src={logo} alt="HireScop" width="190" height="58" className="h-8 sm:h-10 w-auto max-w-[150px] sm:max-w-[190px] object-contain" />
            </Link>
            {NAV.length > 0 && (
              <nav className="flex items-center gap-4 md:gap-6" aria-label="Main">
                {flat.map((item) => <DesktopItem key={item.label} item={item} />)}
                {groups.map((item) => (
                  <span key={item.label} className="hidden md:block"><DesktopItem item={item} /></span>
                ))}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Sign In stays visible at every width */}
            <Link to="/login" className="bounce-link inline-block text-[13px] sm:text-[14px] font-semibold text-slate-800 hover:text-indigo-700">
              Sign In
            </Link>
            <Link
              to="/register"
              className="btn-3d btn-dark-3d inline-flex items-center gap-1.5 h-9 px-3.5 sm:px-4 rounded-lg bg-[#12121C] text-white text-[13px] sm:text-[13.5px] font-semibold"
            >
              Get Started <ArrowRight className="hidden min-[400px]:inline w-3.5 h-3.5" />
            </Link>
            {hasGroups && (
              <button
                type="button"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                className="md:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-800"
              >
                {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {hasGroups && mobileOpen && (
          <nav className="md:hidden border-t border-slate-200/70 bg-white max-h-[calc(100vh-4rem)] overflow-y-auto" aria-label="Mobile">
            <div className="w-[94%] mx-auto py-2">
              {groups.map((item) => <MobileItem key={item.label} item={item} onNavigate={() => setMobileOpen(false)} />)}
            </div>
          </nav>
        )}
      </header>
      {/* the header is fixed, so reserve its height in the page flow */}
      <div className="h-16" aria-hidden />
    </>
  );
}
