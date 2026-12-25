import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, LayoutDashboard, Plus, Sparkles } from 'lucide-react';
import StatCard, { StatStrip } from '../components/dashboard/StatCard';
import ScreeningChart from '../components/dashboard/ScreeningChart';
import HiringPipeline from '../components/dashboard/HiringPipeline';
import RecentCandidates from '../components/dashboard/RecentCandidates';
import TopJobs from '../components/dashboard/TopJobs';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchDashboardTotals } from '../store/slices/dashboardSlice';
import { PlanUsageCard } from '../components/billing/PlanUsage';
import usePlanUsage from '../hooks/usePlanUsage';
import useAdvancedIntelligenceGate from '../hooks/useAdvancedIntelligenceGate';
import useScreeningsLeft, { LOW_SCREENINGS_LEFT } from '../hooks/useScreeningsLeft';
import { getScoreColor } from '../utils/helpers';
import { getPlanInfo } from '../utils/planInfo';

function formatDuration(hours = 0, seconds = 0) {
  const totalSeconds = seconds || hours * 3600;
  if (!totalSeconds || totalSeconds <= 0) return '0m';
  if (totalSeconds < 60) return `${Math.round(totalSeconds)}s`;
  if (totalSeconds < 3600) {
    const mins = totalSeconds / 60;
    return mins < 10 ? `${mins.toFixed(1)}m` : `${Math.round(mins)}m`;
  }
  return `${(totalSeconds / 3600).toFixed(1)}h`;
}

function formatAvgMinutes(avgMinutes = 0, avgSeconds = 0) {
  const seconds = avgSeconds || avgMinutes * 60;
  if (!seconds || seconds <= 0) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return `${(seconds / 60).toFixed(1)} min`;
}

function getHiringTimeCard(totals = {}) {
  const totalSeconds = totals.totalAiSeconds ?? 0;
  const avgSeconds = totals.avgAiSeconds ?? 0;
  const savedHours = totals.timeSavedHours ?? 0;

  return {
    title: 'Productivity',
    value: formatDuration(0, totalSeconds),
    change: null,
    trend: null,
    icon: 'Gauge',
    variant: 'productivity',
    metrics: [
      { label: 'Total Time', value: formatDuration(0, totalSeconds) },
      {
        label: 'Avg. Time/Candidate',
        value: formatAvgMinutes(totals.avgAiMinutes, avgSeconds),
      },
      { label: 'Time Saved', value: formatDuration(savedHours) },
    ],
  };
}

export default function Dashboard() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const totals = useAppSelector((s) => s.dashboard.totals);
  const totalsStatus = useAppSelector((s) => s.dashboard.totalsStatus);
  const planUsage = usePlanUsage();
  const planInfo = getPlanInfo(planUsage.plan);
  const isFree = planInfo.isFree;
  const gate = useAdvancedIntelligenceGate();
  // Only an account without Advanced Intelligence is offered it: once the add-on is bought (Starter, Growth or Enterprise) the
  // link goes. Free has no add-on, so it always shows there.
  const showRiskUpsell = isFree || (['starter', 'growth', 'enterprise'].includes(gate.planId) && gate.showPremiumBadge);
  const screenings = useScreeningsLeft(planUsage.plan);
  const screeningsNoun = screenings.remaining === 1 ? 'screening' : 'screenings';
  const goToAdvancedIntelligence = () => navigate(
    ['starter', 'growth', 'enterprise'].includes(gate.planId)
      ? '/settings?section=billing&highlight=advanced-intelligence'
      : '/pricing',
  );

  useEffect(() => {
    dispatch(fetchDashboardTotals());
  }, [dispatch]);

  const stats = useMemo(() => {
    // Failed request: show a dash instead of a shimmer that never ends. Still loading: show the shimmer.
    if (!totals) {
      const loading = totalsStatus !== 'failed';
      const v = loading ? '0' : '—';
      return [
        { title: 'Jobs Added', value: v, caption: 'All time', icon: 'Briefcase', loading },
        { title: 'Candidates Screened', value: v, caption: 'All time', icon: 'FileText', loading },
        { title: 'Awaiting Review', value: v, caption: 'No decision yet', icon: 'UserCheck', link: { to: '/candidates?view=awaiting-review', label: 'Review' }, loading },
        { title: 'Average Match Score', value: v, icon: 'Target', tone: 'indigo', loading },
        { ...getHiringTimeCard(), loading },
      ];
    }
    const screened = totals.candidatesScreened ?? 0;
    const avgScore = Number(totals.averageMatchScore) || 0;
    return [
      {
        title: 'Jobs Added',
        value: String(totals.jobsAdded ?? 0),
        caption: 'All time',
        icon: 'Briefcase',
        subtitle: totals.jobsAdded ? 'From your job board' : 'No jobs yet',
      },
      {
        title: 'Candidates Screened',
        value: String(screened),
        caption: 'All time',
        icon: 'FileText',
        subtitle: screened ? 'AI screened resumes' : 'No candidates screened yet',
      },
      {
        title: 'Awaiting Review',
        value: String(totals.awaitingReview ?? 0),
        caption: 'No decision yet',
        detail: `${totals.humanReviewed ?? 0} of ${screened} reviewed`,
        progress: screened ? ((totals.humanReviewed ?? 0) / screened) * 100 : 0,
        link: { to: '/candidates?view=awaiting-review', label: 'Review' },
        icon: 'UserCheck',
      },
      {
        title: 'Average Match Score',
        value: `${totals.averageMatchScore ?? 0}%`,
        icon: 'Target',
        tone: 'indigo',
        progress: avgScore,
        caption: 'All time',
        subtitle: screened ? getScoreColor(avgScore).label : 'No candidates screened yet',
      },
      getHiringTimeCard(totals),
    ];
  }, [totals, totalsStatus]);

  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const headline = stats.filter((stat) => stat.variant !== 'productivity');
  const productivityCard = stats.find((stat) => stat.variant === 'productivity');
  const productivity = productivityCard;

  return (
    <div className="flex flex-col gap-6">
      <div className={`flex flex-col gap-4 ${isFree ? 'xl:flex-row xl:items-end xl:justify-between' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-3">
            <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg bg-indigo-50 text-meta font-medium text-indigo-700">
              <LayoutDashboard className="w-3 h-3" /> Dashboard
            </span>
            <p className="eyebrow">{today.replace(/,? /, ' · ').toUpperCase()}</p>
          </div>
          <h1 className="font-bold text-slate-900 tracking-tight">Recruitment Overview</h1>
          <p className="page-subtitle">
            Track your hiring performance and candidate pipeline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Compact plan indicator: the full limits are in the Plan & Usage card at the bottom of the page.
              Free accounts see how many monthly screenings are left (the real server count); it falls back to the plain
              label until that count has loaded. */}
          <button
            type="button"
            onClick={() => {
              // Scroll to the Plan & Usage card and flash a highlight around it so the eye lands on it.
              const card = document.getElementById('plan-usage');
              if (!card) return;
              card.scrollIntoView({ behavior: 'smooth', block: 'start' });
              card.classList.remove('plan-usage-flash');
              void card.offsetWidth; // restart the animation when clicked again
              card.classList.add('plan-usage-flash');
              window.setTimeout(() => card.classList.remove('plan-usage-flash'), 3600);
            }}
            title="Jump to Plan & Usage"
            data-usage-chip
            aria-label={isFree && screenings.ready ? `Free plan: ${screenings.remaining} of ${screenings.limit} screenings left. Jump to Plan & Usage` : undefined}
            className={`group inline-flex cursor-pointer items-center gap-2 rounded-xl border bg-white px-3 text-left text-ui font-medium transition-all duration-200 hover:-translate-y-px hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800 hover:shadow-[0_4px_12px_rgba(99,102,241,0.18)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${
              isFree ? 'min-h-11 py-1.5 lg:min-h-9' : 'h-9'
            } ${isFree && screenings.ready && screenings.remaining === 0 ? 'border-indigo-300 text-indigo-800' : 'border-slate-200 text-slate-700'}`}
          >
            <Gem className="h-3.5 w-3.5 shrink-0 text-indigo-600 transition-transform duration-200 group-hover:scale-110" strokeWidth={2} aria-hidden="true" />
            {isFree && screenings.ready ? (
              <span>Free · {screenings.remaining} of {screenings.limit} {screeningsNoun} left</span>
            ) : (
              <>
                {planInfo.name} Plan
                <span className="text-indigo-600">· Usage</span>
              </>
            )}
          </button>
          <button
            onClick={() => navigate('/jobs/create')}
            className="btn-3d btn-primary-3d inline-flex items-center justify-center gap-2 px-4 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.4} /> Create Job
          </button>
        </div>
      </div>

      {isFree && screenings.ready && screenings.remaining <= LOW_SCREENINGS_LEFT && (
        <div
          role="status"
          data-upgrade-banner
          className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-ui text-slate-800">
            {screenings.remaining === 0
              ? 'You have reached this month\'s screening limit. Upgrade your plan to keep screening.'
              : `${screenings.remaining} ${screeningsNoun} left this month. Upgrade for more.`}
          </p>
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 lg:min-h-9"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Upgrade Plan
          </button>
        </div>
      )}

      {/* Each row is [main | 340px side] with both cards stretched to the same height, so edges line up. */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-stretch">
        <h2 className="sr-only">Key metrics</h2>
        <StatStrip data-tour="dash-stats">
          {headline.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </StatStrip>
        {productivity && <StatCard {...productivity} />}

        <ScreeningChart />
        <HiringPipeline />

        <RecentCandidates upsell={showRiskUpsell ? { label: 'To See Risk / Gap and Interview Questions', onClick: goToAdvancedIntelligence } : undefined} />
        <TopJobs />
      </div>

      {/* Subscription details come after the hiring sections. */}
      <PlanUsageCard
        plan={planUsage.plan}
        status={planUsage.status}
        usage={planUsage.usage}
        showGrowthUpgrade={gate.planId === 'growth' && gate.showPremiumBadge}
      />
    </div>
  );
}
