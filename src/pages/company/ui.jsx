import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';

// Shared building blocks for the Company pages. The class strings mirror the home page (Landing.jsx).
export const WRAP = 'w-[92%] xl:w-[72%] max-w-[1120px] mx-auto';
export const H2 = 'text-[26px] sm:text-[32px] font-bold tracking-[-0.03em] leading-[1.1] text-slate-900';
export const CARD = 'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)]';
export const PRIMARY_BTN =
  'btn-3d btn-primary-3d inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-white text-[13px] font-semibold';
export const PRIMARY_BG = { background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' };

export function PageHero({ tag, title, accent, body, children }) {
  const i = accent ? title.indexOf(accent) : -1;
  return (
    <section className="relative">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        aria-hidden
        style={{
          background:
            'radial-gradient(ellipse 520px 220px at 50% 120px, rgba(129,104,238,0.2), transparent 70%), linear-gradient(rgba(18,18,28,0.035) 1px, transparent 1px) 0 0 / 44px 44px, linear-gradient(90deg, rgba(18,18,28,0.035) 1px, transparent 1px) 0 0 / 44px 44px',
          WebkitMaskImage: 'linear-gradient(180deg, #000 55%, transparent)',
          maskImage: 'linear-gradient(180deg, #000 55%, transparent)',
        }}
      />
      <div className={`${WRAP} relative pt-12 sm:pt-16 text-center`}>
        <span className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-white border border-indigo-100 text-[11px] font-medium text-indigo-700 shadow-sm">
          <Sparkles className="w-3 h-3" /> {tag}
        </span>
        <h1 className="mx-auto mt-6 max-w-[820px] text-[30px] sm:text-[44px] leading-[1.08] font-bold tracking-[-0.035em] text-slate-900">
          {i < 0 ? title : (
            <>
              {title.slice(0, i)}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-500 bg-clip-text text-transparent">{accent}</span>
              {title.slice(i + accent.length)}
            </>
          )}
        </h1>
        {body && <p className="mx-auto mt-5 max-w-[640px] text-[13.5px] sm:text-[14.5px] leading-relaxed text-slate-800">{body}</p>}
        {children}
      </div>
    </section>
  );
}

export function CtaBand({ title, body, primary, secondary }) {
  return (
    <section className={`${WRAP} mt-20 sm:mt-24`}>
      <div
        className="relative overflow-hidden rounded-[28px] px-6 py-12 sm:py-14 text-center text-white"
        style={{
          background:
            'radial-gradient(ellipse 420px 200px at 50% 0, rgba(129,104,238,0.55), transparent 70%), radial-gradient(ellipse 260px 160px at 100% 100%, rgba(59,91,219,0.45), transparent 70%), #170F3A',
        }}
      >
        <h2 className="text-[26px] sm:text-[36px] font-bold tracking-[-0.03em] leading-tight">{title}</h2>
        <p className="mx-auto mt-4 max-w-[560px] text-[13px] leading-relaxed text-indigo-200">{body}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to={primary.to} className="btn-3d btn-light-3d inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-white text-[13px] font-semibold text-indigo-900">
            {primary.label} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {secondary && (
            <Link to={secondary.to} className="btn-3d inline-flex items-center gap-2 h-11 px-6 rounded-xl border border-white/30 text-[13px] font-semibold text-white hover:bg-white/10">
              {secondary.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
