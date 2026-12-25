import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Briefcase, FileText, Layers, Users, ArrowUpRight, Sparkles, PlusCircle } from 'lucide-react';
import { getPlanInfo } from '../../utils/planInfo';
import ExtraProfiles, { extraProfilePrice } from './ExtraProfiles';
import { fetchScreeningUsage } from '../../api/resume';

/** The "Need More Profile Screenings?" box is highlighted once this many (or fewer) monthly screenings are left. */
const LOW_SCREENINGS_LEFT = 10;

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
  // Running low: 10 or fewer monthly screenings left (but not zero). The same box is shown, highlighted, saying how many
  // are left, so the user can top up before hitting the limit. A fixed count, so it means the same on every plan size.
  const monthlyLimit = monthly && typeof monthly.limit === 'number' ? monthly.limit : (scr && !scr.unlimited ? scr.value : null);
  const lowRemaining = extraPrice != null && !exhausted && typeof monthlyLimit === 'number' && monthlyLimit > 0
    && typeof monthlyUsed === 'number' && monthlyLimit - monthlyUsed <= LOW_SCREENINGS_LEFT;
  const low = lowRemaining ? { remaining: Math.max(0, monthlyLimit - monthlyUsed), limit: monthlyLimit } : null;
  // Arriving from the "Monthly Limit Reached" popup / screening panel: bring the quantity box into view and flash a ring
  // around it for a moment, so it is clear which box the button led to.
  const location = useLocation();
  const extraRef = useRef(null);
  const [flash, setFlash] = useState(false);
  const arrived = exhausted && Boolean(location.state?.extraProfiles);
  useEffect(() => {
    if (!arrived) return undefined;
    extraRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const start = setTimeout(() => setFlash(true), 350); // after the scroll has begun, so the ring is seen on arrival
    const stop = setTimeout(() => setFlash(false), 3200);
    return () => { clearTimeout(start); clearTimeout(stop); };
  }, [arrived]);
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
              <span className="text-meta font-semibold text-slate-700">{label}</span>
            </div>
            <p className="mt-3.5 flex items-baseline gap-1.5 flex-wrap">
              {limit ? (
                <>
                  {typeof used === 'number' && !limit.unlimited ? (
                    <>
                      <span className="text-kpi font-bold tracking-tight tabular-nums text-slate-900 leading-none">{used}</span>
                      <span className="text-meta text-slate-500">of {limit.text}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-kpi font-bold tracking-tight tabular-nums text-slate-900 leading-none">{limit.text}</span>
                      <span className="text-meta text-slate-500">{typeof used === 'number' ? `${used} ${unit}` : unit}</span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-ui font-semibold text-slate-500 leading-none py-1.5" title="This limit is not listed for this plan">Not specified</span>
              )}
            </p>
            {counted ? (
              <>
                <div className="mt-3.5 h-1.5 rounded-full bg-indigo-50 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={`${label} used`}>
                  <div className={`h-full rounded-full transition-all ${full ? 'bg-rose-500' : 'bg-indigo-600'}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1.5 font-mono text-meta text-slate-500">{Math.round(pct)}% used</p>
              </>
            ) : (
              <div className="mt-3.5 h-1.5 rounded-full bg-indigo-50/60" aria-hidden="true" />
            )}
            {key === 'screenings' && extraPrice != null && counted && (
              <dl data-screening-detail className="mt-2.5 space-y-0.5 text-meta text-slate-600">
                <div className="flex justify-between gap-2"><dt>Included monthly</dt><dd className="font-semibold text-slate-900">{limit.text}</dd></div>
                <div className="flex justify-between gap-2"><dt>Remaining</dt><dd className="font-semibold text-slate-900">{Math.max(0, limit.value - used)}</dd></div>
                <div className="flex justify-between gap-2"><dt>After the limit</dt><dd className="font-semibold text-slate-900">₹{extraPrice} / extra profile</dd></div>
              </dl>
            )}
          </div>
        );
      })}
    </div>
    {(exhausted || low || (['starter', 'growth'].includes(info.id) && extraPrice != null)) && <div ref={extraRef} data-extra-flash={flash ? 'on' : undefined} className={`mt-3.5 rounded-2xl ${flash ? 'extra-flash' : ''}`}><ExtraProfiles planId={info.id} low={low} usedUp={exhausted} /></div>}
    {/* Enterprise has no fixed price per extra profile (it is quoted by volume), so its box leads to sales. */}
    {info.id === 'enterprise' && (
      <div data-enterprise-screenings className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-white border border-indigo-100 flex items-center justify-center shrink-0">
            <PlusCircle className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h3 className="card-title">Need More Profile Screenings?</h3>
            <p className="mt-1 text-ui text-slate-600">For higher monthly screening volumes, contact us for a quote.</p>
          </div>
        </div>
        <Link
          to="/contact-us"
          className="btn-3d btn-primary-3d inline-flex h-11 w-full items-center justify-center rounded-xl px-6 text-ui font-semibold text-white sm:w-auto"
          style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
        >
          Contact Us
        </Link>
      </div>
    )}
    </div>
  );
}

/** Dashboard card: current plan name + status, the four limits, and an upgrade action where appropriate. */
export function PlanUsageCard({ plan, status, usage, showGrowthUpgrade = false }) {
  const info = getPlanInfo(plan);
  const navigate = useNavigate();
  const active = !status || String(status).toLowerCase() === 'active';
  const showUpgradeButton = info.isFree || info.id === 'starter' || (info.id === 'growth' && showGrowthUpgrade);
  return (
    <section id="plan-usage" data-tour="dash-plan" className="scroll-mt-20 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-indigo-50/40 p-5 sm:p-6 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="card-title">Plan &amp; Usage</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-1 text-meta font-semibold text-white">
            {info.name} Plan
          </span>
          {status && (
            <span className={`inline-flex items-center gap-1 text-meta font-medium ${active ? 'text-emerald-600' : 'text-amber-600'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-amber-500'}`} /> {status}
            </span>
          )}
        </div>
        {showUpgradeButton ? (
          // Use a button for Free/Starter and for Growth without Advanced Intelligence.
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            data-upgrade-plan
            style={info.id === 'growth' ? { '--btn-rim': '#4527b8', '--btn-glow': 'rgba(107, 71, 230, 0.7)', backgroundImage: 'linear-gradient(135deg, #6B47E6 0%, #8B5CF6 55%, #A78BFA 100%)' } : undefined}
            className={info.id === 'growth'
              ? 'see-plans-btn btn-grad-3d inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-ui font-semibold text-white transition-[transform,filter,box-shadow] hover:-translate-y-px active:translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 lg:h-9'
              : 'btn-3d btn-primary-3d inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white hover:bg-indigo-700 lg:h-9'}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Upgrade Plan
          </button>
        ) : !info.isTop && info.id !== 'growth' && (
          <Link to="/pricing" className="inline-flex items-center gap-1 text-meta font-semibold text-indigo-600 hover:text-indigo-700">
            Upgrade Plan <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <PlanUsageTiles plan={plan} usage={usage} className="mt-4" />
    </section>
  );
}
