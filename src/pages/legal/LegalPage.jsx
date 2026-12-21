import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SITE_URL } from '../../config/site';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import { LEGAL_UPDATED, CONTACT_EMAIL } from './content';

const WRAP = 'w-[94%] xl:w-[72%] max-w-[1120px] mx-auto';

function Block({ block, nofollowMail = false }) {
  if (typeof block === 'string') {
    const parts = block.split(CONTACT_EMAIL);
    return (
      <p className="text-[14px] leading-[1.75] text-slate-700">
        {parts.length > 1
          ? parts.flatMap((part, i) => (i < parts.length - 1
            ? [part, <a key={i} href={`mailto:${CONTACT_EMAIL}`} rel={nofollowMail ? 'nofollow' : undefined} className="font-semibold text-indigo-700 underline underline-offset-2">{CONTACT_EMAIL}</a>]
            : [part]))
          : block}
      </p>
    );
  }
  return (
    <ul className="list-disc space-y-2 pl-5 text-[14px] leading-[1.7] text-slate-700 marker:text-indigo-400">
      {block.list.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

/* Dev server only: the share image link becomes a relative path, so clicking it in DevTools opens the local /public file (as the live link does after deploy). */
const localShareUrl = (url) => (import.meta.env.DEV ? url?.replace(/^https:\/\/hirescop\.com(?=\/)/, '') : url);

/* Point the page's single set of <head> tags at this document (and put the home-page values back on leave). */
const HEAD_TAGS = [
  ['meta[name="description"]', 'content', (d) => d.metaDescription],
  ['link[rel="canonical"]', 'href', (d, url) => url],
  ['meta[property="og:title"]', 'content', (d) => d.metaTitle],
  ['meta[property="og:description"]', 'content', (d) => d.metaDescription],
  ['meta[property="og:url"]', 'content', (d, url) => url],
  ['meta[name="twitter:title"]', 'content', (d) => d.metaTitle],
  ['meta[name="twitter:description"]', 'content', (d) => d.metaDescription],
  ['meta[name="twitter:url"]', 'content', (d, url) => url],
  // Optional per-document share image (only documents that define `shareImage` change these tags).
  ['meta[property="og:image"]', 'content', (d) => localShareUrl(d.shareImage?.url)],
  ['meta[property="og:image:secure_url"]', 'content', (d) => localShareUrl(d.shareImage?.url)],
  ['meta[property="og:image:type"]', 'content', (d) => d.shareImage?.type],
  ['meta[property="og:image:width"]', 'content', (d) => d.shareImage?.width],
  ['meta[property="og:image:height"]', 'content', (d) => d.shareImage?.height],
  ['meta[property="og:image:alt"]', 'content', (d) => d.shareImage?.alt],
  ['meta[name="twitter:image"]', 'content', (d) => localShareUrl(d.shareImage?.url)],
  ['meta[name="twitter:image:alt"]', 'content', (d) => d.shareImage?.alt],
];

function useHead(doc, url) {
  useEffect(() => {
    const restore = [];
    HEAD_TAGS.forEach(([selector, attr, value]) => {
      const el = document.head.querySelector(selector);
      const next = value(doc, url);
      if (!el || next == null) return;
      restore.push([el, attr, el.getAttribute(attr)]);
      el.setAttribute(attr, next);
    });
    return () => {
      restore.forEach(([el, attr, old]) => el.setAttribute(attr, old));
    };
  }, [doc, url]);
}

/** Scrolls to a section without touching the address bar (no "#section" is added to the URL). */
function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  el.focus({ preventScroll: true });
}

/** Shared layout for the Privacy Policy and Terms & Conditions pages. */
export default function LegalPage({ doc, other, noSchema = false, noKeywords = false, nofollowMail = false }) {
  const url = `${SITE_URL}${doc.path}`;
  const { pathname } = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);
  useHead(doc, url);
  useWithoutHeadTags('script[type="application/ld+json"]', noSchema);
  useWithoutHeadTags('meta[name="keywords"]', noKeywords);
  return (
    <article className={`${WRAP} pt-8 sm:pt-12 pb-8`}>
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 py-2 text-[13px] font-semibold text-indigo-700 hover:text-indigo-900">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to home
      </Link>

      <header className="mt-6 max-w-[760px]">
        <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-indigo-600">Legal</p>
        <h1 className="mt-3 text-[34px] sm:text-[44px] font-bold tracking-[-0.03em] leading-[1.05] text-slate-900">{doc.title}</h1>
        <p className="mt-3 text-[13px] font-medium text-slate-600">Last updated: {LEGAL_UPDATED}</p>
        <p className="mt-5 text-[15px] leading-relaxed text-slate-700">{doc.intro}</p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
        <nav aria-label={`${doc.title} contents`} className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-[12px] font-bold uppercase tracking-wider text-slate-900">On this page</p>
          <ul className="mt-3 space-y-0.5 border-l border-slate-200 pl-4 lg:space-y-1.5">
            {doc.sections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => scrollToSection(s.id)}
                  className="bounce-link inline-flex min-h-11 lg:min-h-10 items-center py-1 text-left text-[13px] font-medium text-slate-700 hover:text-indigo-700"
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 max-w-[760px] space-y-10">
          {doc.sections.map((s) => (
            <section key={s.id} id={s.id} tabIndex={-1} className="scroll-mt-24 focus:outline-none">
              <h2 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-slate-900">{s.title}</h2>
              <div className="mt-3 space-y-3.5">
                {s.body.map((b, i) => <Block key={i} block={b} nofollowMail={nofollowMail} />)}
              </div>
            </section>
          ))}

          <p className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-[13px] text-slate-700">
            See also our{' '}
            <Link to={other.path} className="font-semibold text-indigo-700 underline underline-offset-2">{other.title}</Link>.
          </p>
        </div>
      </div>
    </article>
  );
}
