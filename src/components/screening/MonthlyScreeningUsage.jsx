import { Gauge } from 'lucide-react';
import { Link } from 'react-router-dom';

const fmtDate = (iso) => {
  const d = new Date(String(iso).endsWith('Z') ? iso : `${iso}Z`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * "Monthly Profile Screenings": profiles whose AI screening completed this month, out of the plan's allowance.
 * The numbers come from the server (/api/screening/usage); `fallbackLimitText` is the Pricing page's wording for plans
 * with no hard cap (Enterprise lists "1,000+").
 */
export default function MonthlyScreeningUsage({ usage, fallbackLimitText, showUpgrade, allowExtra, extraLink, allowUpgrade = true }) {
  if (!usage) return null;
  const { used, limit, remaining, pending, period_end: periodEnd } = usage;
  const capped = typeof limit === 'number';
  // "Exhausted" means the screenings really are used up. While the last resumes are still being screened (used < limit,
  // remaining 0) the allowance is only reserved, and it comes back if one of them fails.
  const exhausted = capped && used >= limit;
  // 100% only when the allowance is really used up (299 / 300 would otherwise round up to a full bar)
  const pct = capped && limit > 0 ? (exhausted ? 100 : Math.min(99, Math.round((used / limit) * 100))) : 0;
  const barColor = exhausted ? 'bg-rose-500' : pct >= 90 ? 'bg-amber-500' : 'bg-indigo-600';

  return (
    <div data-monthly-usage className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
      <p className="flex items-center gap-2 eyebrow text-indigo-700!">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50"><Gauge className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden /></span> MONTHLY PROFILE SCREENINGS
      </p>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span data-usage-used className="text-kpi font-bold leading-none tracking-tight tabular-nums text-slate-900">{used}</span>
        <span data-usage-limit className="text-ui text-slate-500">/ {capped ? limit : fallbackLimitText || 'Unlimited'}</span>
      </p>
      {capped && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
          <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      {capped && !exhausted && (
        <p data-usage-remaining className="mt-3 text-meta text-slate-600">
          {remaining} profile screening{remaining === 1 ? '' : 's'} remaining this month.
        </p>
      )}
      {exhausted && (
        <div data-usage-exhausted className="mt-3 rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2.5 text-meta text-rose-800">
          You&apos;ve used all {limit} profile screenings for this month.
          {periodEnd ? ` Your allowance resets on ${fmtDate(periodEnd)}.` : ''}
          {showUpgrade && allowExtra && extraLink ? (
            <>
              {' '}{allowUpgrade ? 'Purchase extra profiles or upgrade your plan to screen more profiles.' : 'Purchase extra profiles to screen more profiles.'}
              <span className="mt-2.5 flex flex-col gap-2">
                <Link
                  to={extraLink.to}
                  state={extraLink.state}
                  data-panel-extra
                  className="flex h-9 items-center justify-center rounded-lg bg-indigo-600 px-3 text-meta font-semibold text-white transition hover:bg-indigo-700"
                >
                  Purchase Extra Profiles
                </Link>
                {allowUpgrade && (
                  <Link
                    to="/pricing"
                    data-panel-upgrade
                    className="flex h-9 items-center justify-center rounded-lg border border-indigo-200 bg-white px-3 text-meta font-semibold text-indigo-700 transition hover:bg-indigo-50"
                  >
                    Upgrade Plan
                  </Link>
                )}
              </span>
            </>
          ) : showUpgrade ? (
            <>
              {' '}
              <Link to="/pricing" className="font-semibold underline underline-offset-2">Upgrade your plan</Link> to screen more profiles.
            </>
          ) : null}
        </div>
      )}
      {!capped && <p className="mt-3 text-meta text-slate-600">Your plan includes {fallbackLimitText || 'unlimited'} profile screenings per month.</p>}
      {pending > 0 && <p className="mt-2 text-meta text-slate-500">{pending} resume{pending === 1 ? ' is' : 's are'} being screened now.</p>}
    </div>
  );
}
