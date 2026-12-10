import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Briefcase, FileText, Layers, Users, ArrowUpRight } from 'lucide-react';
import { getPlanInfo } from '../../utils/planInfo';
import ExtraProfiles, { extraProfilePrice } from './ExtraProfiles';
import { fetchScreeningUsage } from '../../api/resume';

/**
 * The four plan limits as cards with usage bars. `usage` holds what the app can really count (screenings this month,
 * active jobs, users); a limit that has no counter (CVs per scan) is shown as a plain limit.
 */
export default function PlanUsageTiles({ plan, usage = {}, className = '' }) {
  const info = getPlanInfo(plan);
  const extraPrice = extraProfilePrice(info.id);
  // The monthly allowance as the server counts it (completed screenings this billing month). Falls back to the dashboard count.
  const [monthly, setMonthly] = useState(null);
  useEffect(() => {
    if (extraPrice == null) return;
    fetchScreeningUsage().then(setMonthly).catch(() => {});
  }, [extraPrice]);
  const monthlyUsed = monthly && typeof monthly.limit === 'number' ? monthly.used : usage.screenings;
  const tiles = [
    { key: 'screenings', label: 'Profile screenings per month', icon: FileText, limit: info.screenings, used: monthlyUsed, unit: 'this month' },
    { key: 'users', label: 'Maximum users', icon: Users, limit: info.users, used: usage.users, unit: 'in use' },
    { key: 'jobs', label: 'Maximum active jobs', icon: Briefcase, limit: info.jobs, used: usage.jobs, unit: 'active' },
    { key: 'scan', label: 'CVs allowed in a single scan', icon: Layers, limit: info.scan, used: null, unit: 'per scan' },
  ];
  const scr = info.screenings;
  const monthlyExhausted = monthly && typeof monthly.limit === 'number' && monthly.used >= monthly.limit;
  const exhausted = extraPrice != null && (monthlyExhausted || (scr?.value && typeof monthlyUsed === 'number' && monthlyUsed >= scr.value));
  // Arriving from the "Monthly Limit Reached" popup / screening panel: bring the quantity box into view.
  const location = useLocation();
  const extraRef = useRef(null);
  useEffect(() => {
    if (exhausted && location.state?.extraProfiles) extraRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [exhausted, location.state]);
  return (
    <div className={className}>
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      {tiles.map(({ key, label, icon: Icon, limit, used, unit }) => {
        const counted = typeof used === 'number' && limit?.value;
        const pct = counted ? Math.min(100, (used / limit.value) * 100) : 0;
        const full = counted && used >= limit.value && !limit.atLeast;
        return (
          <div key={key} data-plan-limit={key} className="rounded-xl border border-indigo-100/70 bg-white p-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5 text-indigo-600" strokeWidth={1.8} />
              </span>
              <span className="text-xs font-medium text-slate-600 leading-snug">{label}</span>
            </div>
            <p className="mt-3.5 flex items-baseline gap-1.5 flex-wrap">
              {limit ? (
                <>
                  {typeof used === 'number' && !limit.unlimited ? (
                    <>
                      <span className="text-[26px] font-bold tracking-tight tabular-nums text-slate-900 leading-none">{used}</span>
                      <span className="text-xs text-slate-500">of {limit.text}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-[26px] font-bold tracking-tight tabular-nums text-slate-900 leading-none">{limit.text}</span>
                      <span className="text-xs text-slate-500">{typeof used === 'number' ? `${used} ${unit}` : unit}</span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-[15px] font-semibold text-slate-400 leading-none py-1.5" title="This limit is not listed for this plan">Not specified</span>
              )}
            </p>
            {counted ? (
              <>
                <div className="mt-3.5 h-1.5 rounded-full bg-indigo-50 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={`${label} used`}>
                  <div className={`h-full rounded-full transition-all ${full ? 'bg-rose-500' : 'bg-indigo-600'}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1.5 font-mono text-[10.5px] text-slate-500">{Math.round(pct)}% used</p>
              </>
            ) : (
              <div className="mt-3.5 h-1.5 rounded-full bg-indigo-50/60" aria-hidden="true" />
            )}
            {key === 'screenings' && extraPrice != null && counted && (
              <dl data-screening-detail className="mt-2.5 space-y-0.5 text-[11.5px] text-slate-600">
                <div className="flex justify-between gap-2"><dt>Included monthly</dt><dd className="font-semibold text-slate-900">{limit.text}</dd></div>
                <div className="flex justify-between gap-2"><dt>Remaining</dt><dd className="font-semibold text-slate-900">{Math.max(0, limit.value - used)}</dd></div>
                <div className="flex justify-between gap-2"><dt>After the limit</dt><dd className="font-semibold text-slate-900">₹{extraPrice} / extra profile</dd></div>
              </dl>
            )}
          </div>
        );
      })}
    </div>
    {exhausted && <div ref={extraRef}><ExtraProfiles planId={info.id} className="mt-3.5" /></div>}
    </div>
  );
}

/** Dashboard card: current plan name + status, the four limits, and an upgrade link for plans below the top one. */
export function PlanUsageCard({ plan, status, usage }) {
  const info = getPlanInfo(plan);
  const active = !status || String(status).toLowerCase() === 'active';
  return (
    <section data-tour="dash-plan" className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-indigo-50/40 p-5 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[14px] font-semibold tracking-tight text-slate-900">Plan &amp; Usage</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white">
            {info.name} Plan
          </span>
          {status && (
            <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${active ? 'text-emerald-600' : 'text-amber-600'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-amber-500'}`} /> {status}
            </span>
          )}
        </div>
        {!info.isTop && (
          <Link to="/pricing" className="inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 hover:text-indigo-700">
            {info.isFree ? 'See plans' : 'Upgrade plan'} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <PlanUsageTiles plan={plan} usage={usage} className="mt-4" />
    </section>
  );
}
