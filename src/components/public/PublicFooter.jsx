import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

import { FOOTER_COLUMNS } from '../../config/site';
import { preloadFor } from '../../lazyPages';

const linkClass = 'bounce-link inline-flex items-center text-[13px] leading-snug font-medium text-slate-900 hover:text-indigo-700';

// lucide-react no longer ships brand icons, so the social icons are inline SVGs.
const fill = { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true, className: 'w-4 h-4' };
const line = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, className: 'w-4 h-4' };

const SOCIALS = [
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/',
    icon: (
      <svg {...fill}><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
    ),
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/thehirescop/',
    icon: (
      <svg {...line}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></svg>
    ),
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/showcase/hirescop/',
    icon: (
      <svg {...fill}><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg>
    ),
  },
  {
    label: 'Twitter',
    href: 'https://x.com/thehirescop',
    icon: (
      <svg {...fill}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
    ),
  },
  {
    label: 'YouTube',
    href: 'https://www.youtube.com/@HireScop',
    icon: (
      <svg {...line}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" /></svg>
    ),
  },
];

function SocialLinks() {
  return (
    <ul className="flex items-center gap-2">
      {SOCIALS.map(({ label, href, icon }) => (
        <li key={label}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            aria-label={label}
            className="btn-3d w-11 h-11 lg:w-10 lg:h-10 rounded-full border border-slate-300 bg-white text-slate-800 hover:text-indigo-700 hover:border-indigo-300 inline-flex items-center justify-center"
          >
            {icon}
          </a>
        </li>
      ))}
    </ul>
  );
}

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
  // Sections open and close independently. All start closed on phones; a tap opens one (tablets and up show all five).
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

        {/* Dropdowns stacked on phones; from tablet width all five columns are open. */}
        {FOOTER_COLUMNS.length > 0 && (
          <nav
            aria-label="Footer"
            className="mt-8 grid grid-cols-1 items-start gap-x-8 md:grid-cols-5 md:gap-x-6"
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
