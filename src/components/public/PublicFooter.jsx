import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

import { FOOTER_COLUMNS } from '../../config/site';
import { preloadFor } from '../../lazyPages';
import SocialLinks from './SocialLinks';

const linkClass = 'bounce-link inline-flex items-center text-[13px] leading-snug font-medium text-slate-900 hover:text-indigo-700';

function BrandBlock({ className = '' }) {
  return (
    <div className={className}>
      <Link to="/" className="inline-flex min-h-11 items-center lg:min-h-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" aria-label="HireScop home">
        <img src="/assets/logo.webp" alt="HireScop" width="400" height="122" className="h-6 min-[360px]:h-[33px] min-[400px]:h-[37px] sm:h-[41px] lg:h-[60px] w-auto max-w-full object-contain" />
      </Link>
      <p className="mt-3.5 text-[13.5px] font-medium leading-snug text-slate-800 sm:text-[14px]">AI-Powered Hiring Intelligence.</p>
    </div>
  );
}

function FooterSection({ col, open, onToggle, renderLink, desktop }) {
  const uid = useId();
  const buttonId = `${uid}-btn`;
  const panelId = `${uid}-panel`;
  const headingClass = 'text-[13px] font-bold text-slate-900';

  // A heading with no links under it has nothing to expand, so it stays a plain label (no dead button).
  if (col.items.length === 0) {
    return (
      <div className="min-w-0 border-b border-slate-200/80 md:border-b-0">
        <p className={`${headingClass} flex min-h-12 items-center md:min-h-11`}>{col.label}</p>
      </div>
    );
  }

  // Laptop and wider: plain heading with the links always shown (no dropdown).
  if (desktop) {
    return (
      <div className="min-w-0">
        <p className={`${headingClass} m-0 flex min-h-11 items-center`}>{col.label}</p>
        <ul className="space-y-1 pb-3">
          {col.items.map((item) => (
            <li key={item.label}>{renderLink(item)}</li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="min-w-0 border-b border-slate-200/80">
      <div className="m-0">
        <button
          type="button"
          id={buttonId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className={`${headingClass} group flex min-h-12 w-full items-center justify-between gap-2 rounded-md text-left transition-colors hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 lg:min-h-11`}
        >
          <span>{col.label}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-300 ease-out motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      {/* grid-rows 0fr -> 1fr animates height without measuring; inert keeps collapsed links out of the tab order. */}
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="overflow-hidden">
          <ul className="space-y-0 pb-3 md:space-y-1">
            {col.items.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

const DESKTOP_QUERY = '(min-width: 768px)';

// True on tablets and up (Tailwind md); the footer dropdowns only exist on phones, below that.
function useIsDesktop() {
  const get = () => typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches;
  const [desktop, setDesktop] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return desktop;
}

export default function PublicFooter() {
  const { pathname, hash } = useLocation();
  const desktop = useIsDesktop();
  // Sections open and close independently. All start closed on phones; a tap opens one (tablets and up show them all).
  const [openSections, setOpenSections] = useState(() => new Set());
  const toggle = (label) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });

  // Phones have no hover, so a tapped page would only start downloading at the tap. Fetch the footer's pages as soon as
  // the footer comes near the screen (not when the visitor asked the browser to save data).
  const footer = useRef(null);
  useEffect(() => {
    const el = footer.current;
    if (!el || typeof IntersectionObserver === 'undefined' || navigator.connection?.saveData) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      [...FOOTER_COLUMNS.flatMap((col) => col.items.map((item) => item.to)), '/privacy-policy', '/terms-and-conditions']
        .forEach((to) => to && preloadFor(to));
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleHashClick = (to) => {
    if (!to?.startsWith('/#')) return;
    const targetHash = to.slice(1);
    if (pathname === '/' && hash === targetHash) {
      const id = decodeURIComponent(targetHash.slice(1));
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderLink = (item) =>
    item.soon ? (
      <span className="inline-flex items-center min-h-11 lg:min-h-8 text-[13px] leading-snug font-medium text-slate-800 cursor-default">{item.label}</span>
    ) : (
      <Link
        to={item.to}
        onClick={() => handleHashClick(item.to)}
        className={`${linkClass} min-h-11 min-w-11 lg:min-h-8 lg:min-w-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2`}
      >
        {item.label}
      </Link>
    );

  return (
    <footer ref={footer} className="mt-10 overflow-x-clip border-t border-slate-200 bg-[#F8F7FE]">
      <div className="w-[94%] xl:w-[72%] max-w-[1120px] mx-auto pt-10 pb-6">
        <BrandBlock className="text-left" />

        {/* Dropdowns stacked on phones; from tablet width all columns are open. */}
        {FOOTER_COLUMNS.length > 0 && (
          <nav
            aria-label="Footer"
            className={`mt-8 grid grid-cols-1 items-start gap-x-8 md:gap-x-6 ${FOOTER_COLUMNS.length > 4 ? 'md:grid-cols-5' : 'md:grid-cols-4'}`}
          >
            {FOOTER_COLUMNS.map((col) => (
              <FooterSection
                key={col.label}
                col={col}
                open={openSections.has(col.label)}
                onToggle={() => toggle(col.label)}
                renderLink={renderLink}
                desktop={desktop}
              />
            ))}
          </nav>
        )}

      </div>

      {/* Oversized, faded brand name that fades out towards the bottom; decorative only. */}
      <div aria-hidden="true" className="pointer-events-none mt-6 select-none text-center sm:-mt-6 lg:-mt-12">
        <span
          className="block bg-gradient-to-b from-indigo-300/30 via-indigo-200/20 to-indigo-200/8 bg-clip-text font-extrabold leading-[1.08] tracking-[-0.04em] text-transparent"
          style={{ fontSize: 'clamp(56px, 17.5vw, 260px)' }}
        >
          HireScop
        </span>
      </div>

      <div className="relative w-[94%] xl:w-[72%] max-w-[1120px] mx-auto pb-6 mt-2 sm:-mt-8">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <SocialLinks />
          <ul className="flex items-center gap-2 text-[13px] font-medium text-slate-800">
            <li><Link to="/privacy-policy" className="inline-flex min-h-11 items-center px-2 hover:text-indigo-700 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">Privacy Policy</Link></li>
            <li><Link to="/terms-and-conditions" className="inline-flex min-h-11 items-center px-2 hover:text-indigo-700 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">Terms &amp; Conditions</Link></li>
          </ul>
        </div>
        <div className="mt-5 border-t border-slate-200 pt-4">
          <p className="text-[12.5px] text-slate-700 text-center sm:text-left">© 2026 HireScop. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
