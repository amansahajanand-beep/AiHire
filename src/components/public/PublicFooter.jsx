import { Link } from 'react-router-dom';
import logo from '../../assets/logo.png';
import { FOOTER_COLUMNS } from '../../config/site';

const linkClass = 'bounce-link inline-block text-[13px] leading-snug font-medium text-slate-700 hover:text-indigo-700';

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
    href: 'https://www.instagram.com/',
    icon: (
      <svg {...line}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></svg>
    ),
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/',
    icon: (
      <svg {...fill}><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg>
    ),
  },
  {
    label: 'Twitter',
    href: 'https://twitter.com/',
    icon: (
      <svg {...fill}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
    ),
  },
  {
    label: 'YouTube',
    href: 'https://www.youtube.com/',
    icon: (
      <svg {...line}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" /></svg>
    ),
  },
];

export default function PublicFooter() {
  return (
    <footer className="overflow-x-clip">
      <div className="w-[94%] xl:w-[72%] max-w-[1120px] mx-auto mt-14 pt-10 pb-8 border-t border-slate-200/80">
        <div className="flex flex-col gap-8 md:flex-row md:justify-between">
          <div className="text-center md:text-left">
            <Link to="/" className="inline-flex items-center" aria-label="HireScop home">
              <img src={logo} alt="HireScop" width="170" height="52" className="h-9 w-auto max-w-[170px] object-contain" />
            </Link>
            <p className="mt-3 text-[13px] font-medium text-slate-700">AI-Powered Hiring Intelligence.</p>
          </div>

          {FOOTER_COLUMNS.length > 0 && (
            <nav aria-label="Footer" className="flex flex-wrap justify-center md:justify-end gap-x-12 gap-y-8 text-center sm:text-left">
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.label} className="space-y-2.5 min-w-0">
                  <p className="text-[13px] font-bold text-slate-900">{col.label}</p>
                  <ul className="space-y-2.5">
                    {col.items.map((item) => (
                      <li key={item.to}><Link to={item.to} className={linkClass}>{item.label}</Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200/80 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <p className="text-[12.5px] text-slate-700 text-center">© 2026 HireScop. All rights reserved.</p>
          <ul className="flex items-center gap-2">
            {SOCIALS.map(({ label, href, icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="btn-3d w-9 h-9 rounded-lg border border-slate-300 bg-white text-slate-700 hover:text-indigo-700 hover:border-indigo-300 inline-flex items-center justify-center"
                >
                  {icon}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
