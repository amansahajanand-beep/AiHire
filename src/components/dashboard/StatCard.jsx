import { Briefcase, FileText, Clock, Sparkles, Gauge, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '../ui/Skeleton';

const iconMap = {
  Briefcase,
  Users: FileText,
  UserCheck: Clock,
  Target,
  Clock: Gauge,
  FileText,
  Sparkles,
  Gauge,
};

// Icon tile colours per metric (soft tint + matching icon colour).
const tones = {
  Briefcase: 'bg-indigo-50 text-indigo-600',
  FileText: 'bg-indigo-50 text-indigo-600',
  UserCheck: 'bg-amber-50 text-amber-600',
  Target: 'bg-indigo-50 text-indigo-600',
};

// Fill colour of the thin progress bar in the card footer.
const barTones = { amber: 'bg-amber-500', indigo: 'bg-indigo-500' };

// Placeholder blocks on the dark Productivity card (the grey shimmer would look out of place there).
const darkBlock = 'rounded bg-white/15 animate-pulse motion-reduce:animate-none';

/** The white card that holds the four headline metrics, divided by hairlines. */
export function StatStrip({ children, ...rest }) {
  return (
    <div {...rest} className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(18,18,28,0.04)] grid grid-cols-2 lg:grid-cols-4 overflow-hidden h-full">
      {children}
    </div>
  );
}

function splitValue(value) {
  const m = /^([\d.,]+)\s*([a-zA-Z%]+)$/.exec(String(value ?? ''));
  return m ? { num: m[1], unit: m[2] } : { num: String(value ?? ''), unit: '' };
}

export default function StatCard({
  title,
  value,
  caption,
  detail,
  subtitle,
  icon,
  metrics,
  progress,
  tone = 'amber',
  link,
  loading = false,
  variant = 'default',
  upsell,
}) {
  const Icon = iconMap[icon] || Briefcase;

  if (variant === 'productivity' || metrics?.length) {
    const list = metrics || [];
    const hero = list.find((m) => m.label === 'Time Saved') || { label: 'Time Saved', value };
    const rest = list.filter((m) => m !== hero);
    const { num, unit } = splitValue(hero.value);
    return (
      <div
        className="relative overflow-hidden rounded-2xl text-white p-5 h-full flex flex-col shadow-[0_10px_30px_-12px_rgba(31,20,80,0.6)]"
        style={{ background: 'linear-gradient(155deg, #1B1442 0%, #2B1B70 55%, #3B2796 100%)' }}
        aria-busy={loading || undefined}
      >
        <div className="pointer-events-none absolute -right-10 top-8 w-64 h-64 rounded-full opacity-60" style={{ background: 'radial-gradient(circle, rgba(129,104,238,0.55) 0%, rgba(129,104,238,0) 65%)' }} />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <p className="text-heading font-semibold tracking-tight">Productivity</p>
            <span className="font-mono text-label font-semibold tracking-[0.1em] uppercase px-1.5 py-0.5 rounded bg-white/15 text-white/80">
              All time
            </span>
          </div>
          <span className="w-7 h-7 rounded-full border border-white/25 flex items-center justify-center">
            <Gauge className="w-3.5 h-3.5 text-white/90" />
          </span>
        </div>

        <div className="relative mt-4 mb-4">
          {loading ? (
            // 34px = the height of the loaded number line (the 34px hero figure; its line height is 1)
            <div aria-hidden="true" className={`h-[34px] w-24 ${darkBlock}`} />
          ) : (
            <p className="leading-none">
              <span className="text-hero font-bold tracking-tight tabular-nums">{num}</span>
              {unit && <span className="text-heading font-medium text-white/70 ml-1">{unit}</span>}
            </p>
          )}
          <p className="text-meta text-white/65 mt-2">{hero.label}</p>
        </div>

        <div className="relative mt-auto pt-4 border-t border-white/15 grid grid-cols-2 gap-x-4">
          <p className="col-span-2 mb-2.5 text-meta font-semibold text-white/85">AI Engine Screening Speed</p>
          {rest.map((m) => {
            const parts = splitValue(m.value);
            return (
              <div key={m.label} className="min-w-0">
                {loading ? (
                  <div aria-hidden="true" className={`h-[26px] w-14 ${darkBlock}`} />
                ) : (
                  <p className="leading-none">
                    <span className="text-kpi font-bold tabular-nums">{parts.num}</span>
                    {parts.unit && <span className="text-ui text-white/70 ml-0.5">{parts.unit}</span>}
                  </p>
                )}
                <p className="text-meta text-white/60 mt-1.5">{m.label}</p>
              </div>
            );
          })}
        </div>
        {/* Free plan only: one quiet line under the figures, so the card keeps its size and look. */}
        {upsell && !loading && (
          <p className="relative mt-2 text-meta text-white/65">
            {upsell.text}{' '}
            <button
              type="button"
              onClick={upsell.onClick}
              className="relative rounded font-semibold text-white underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3.5 before:content-[''] hover:text-white/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 lg:before:-inset-y-1"
            >
              {upsell.label}
            </button>
          </p>
        )}
      </div>
    );
  }

  const { num, unit } = splitValue(value);
  // Every card ends with the same footer: a bar slot, a caption, one line of detail, and (optionally) a link.
  // The slot is always there, so the captions sit at the same height across the four cards.
  const note = detail || subtitle;
  const pct = progress == null ? null : Math.max(0, Math.min(100, progress));
  return (
    <div
      className="p-5 min-w-0 flex flex-col border-slate-200/70 border-b lg:border-b-0 border-r [&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:last:border-r-0 last:border-b-0"
      aria-busy={loading || undefined}
    >
      {/* Icon beside the title; where the card is too narrow for a two-line title (phones under 400px and the
          1280-1399px desktop range) the icon sits above it instead, so titles never run to three or four lines. */}
      <div className="flex items-center max-[399px]:items-start xl:max-[1399px]:items-start gap-2.5 min-h-[34px] max-[399px]:flex-col max-[399px]:gap-2 max-[399px]:min-h-[68px] xl:max-[1399px]:flex-col xl:max-[1399px]:gap-2 xl:max-[1399px]:min-h-[68px]">
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tones[icon] || tones.FileText}`}>
          <Icon className="w-[15px] h-[15px]" strokeWidth={1.9} />
        </span>
        <p className="text-ui font-semibold text-slate-800">{title}</p>
      </div>

      <div className="mt-4 h-[34px] flex items-center">
        {loading ? (
          <Skeleton className="h-8 w-20 rounded-lg" />
        ) : (
          <p className="leading-none">
            <span className="text-hero font-bold tracking-tight tabular-nums text-slate-900">{num}</span>
            {unit && <span className="text-heading font-medium text-slate-500 ml-0.5">{unit}</span>}
          </p>
        )}
      </div>

      <div className="mt-4">
        <div className="h-1 rounded-full bg-slate-200/80 overflow-hidden" aria-hidden="true" style={{ visibility: pct == null ? 'hidden' : 'visible' }}>
          {pct != null && !loading && (
            <div
              className={`h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${barTones[tone] || barTones.amber}`}
              style={{ width: `${pct}%` }}
            />
          )}
        </div>

        <div className="mt-3 min-h-4 text-meta font-medium leading-4 text-slate-600">
          {caption || (loading ? <Skeleton className="h-3 w-24" /> : null)}
        </div>
        <div className="mt-1 min-h-4 text-meta leading-4 text-slate-500">
          {loading ? <Skeleton className="h-3 w-28 max-w-full" /> : note}
        </div>

        {link && (
          <Link
            to={link.to}
            className="tap-target mt-2 inline-flex items-center gap-1 text-meta font-semibold text-indigo-600 hover:text-indigo-700"
          >
            {link.label} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </div>
  );
}
