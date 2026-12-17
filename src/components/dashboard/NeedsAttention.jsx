import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Briefcase, CheckCircle2, ChevronRight, UserCheck } from 'lucide-react';
import Card from '../ui/Card';
import { Skeleton, SkeletonRegion } from '../ui/Skeleton';
import { CARD_PAD } from './dashStyles';
import { isScreeningFailed } from '../../utils/helpers';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchCandidates } from '../../store/slices/candidatesSlice';
import { fetchJobs } from '../../store/slices/jobsSlice';

const TONES = {
  amber: { tile: 'bg-amber-50 text-amber-600', count: 'text-slate-900' },
  rose: { tile: 'bg-rose-50 text-rose-600', count: 'text-slate-900' },
  indigo: { tile: 'bg-indigo-50 text-indigo-600', count: 'text-slate-900' },
};

function AttentionItem({ to, icon: Icon, tone, count, label, hint }) {
  const t = TONES[tone];
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30"
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${t.tile}`}>
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={`text-kpi font-bold tabular-nums tracking-tight ${t.count}`}>{count}</span>
          <span className="text-ui font-semibold text-slate-800">{label}</span>
        </span>
        <span className="mt-1 block truncate text-meta text-slate-500">{hint}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}

/**
 * "Needs Your Attention": what a recruiter has to act on, built only from data the Dashboard already loads.
 *  - Awaiting review: the same `awaitingReview` total as the "Awaiting Review" KPI (dashboard totals).
 *  - Failed screenings: candidates whose AI screening failed (the full candidates list, which the API returns unpaged).
 *  - Published jobs with no applicants: jobs with status "Published" and a candidate count of 0.
 * A category whose data has not loaded, or failed to load, is left out rather than guessed.
 */
export default function NeedsAttention() {
  const dispatch = useAppDispatch();
  const totals = useAppSelector((s) => s.dashboard.totals);
  const totalsStatus = useAppSelector((s) => s.dashboard.totalsStatus);
  const list = useAppSelector((s) => s.candidates.lists['all::all']);
  const jobs = useAppSelector((s) => s.jobs.items);
  const jobsStatus = useAppSelector((s) => s.jobs.status);
  const jobsFetchedAt = useAppSelector((s) => s.jobs.fetchedAt);

  useEffect(() => {
    // Cached: these are the same requests the cards below make, so no extra network calls.
    dispatch(fetchCandidates());
    dispatch(fetchJobs());
  }, [dispatch]);

  const awaitingReady = totals != null && Number.isFinite(Number(totals.awaitingReview));
  const failedReady = Array.isArray(list?.items) && list.status !== 'failed';
  const jobsReady = jobsFetchedAt != null;

  const awaiting = awaitingReady ? Number(totals.awaitingReview) : 0;
  const failed = useMemo(() => (failedReady ? list.items.filter(isScreeningFailed).length : 0), [failedReady, list]);
  const emptyJobs = useMemo(
    () => (jobsReady ? jobs.filter((j) => j.status === 'Published' && !(j.candidates > 0)) : []),
    [jobsReady, jobs],
  );

  const items = [];
  if (awaiting > 0) {
    items.push({
      key: 'awaiting', to: '/candidates?view=awaiting-review', icon: UserCheck, tone: 'amber', count: awaiting,
      label: awaiting === 1 ? 'candidate awaiting review' : 'candidates awaiting review',
      hint: 'Open them in Candidates',
    });
  }
  if (failed > 0) {
    items.push({
      key: 'failed', to: '/candidates?view=failed-screening', icon: AlertTriangle, tone: 'rose', count: failed,
      label: failed === 1 ? 'failed screening' : 'failed screenings',
      hint: 'Open them in Candidates',
    });
  }
  if (emptyJobs.length > 0) {
    items.push({
      key: 'jobs', to: emptyJobs.length === 1 ? `/jobs/${emptyJobs[0].id}` : '/jobs?status=Published&applicants=none', icon: Briefcase, tone: 'indigo', count: emptyJobs.length,
      label: emptyJobs.length === 1 ? 'published job with no applicants' : 'published jobs with no applicants',
      hint: emptyJobs.length === 1 ? emptyJobs[0].title : emptyJobs.slice(0, 2).map((j) => j.title).join(', ') + (emptyJobs.length > 2 ? '…' : ''),
    });
  }

  const pending = (!awaitingReady && totalsStatus !== 'failed') || (!failedReady && list?.status !== 'failed') || (!jobsReady && jobsStatus !== 'failed');
  const anyReady = awaitingReady || failedReady || jobsReady;
  if (!pending && !anyReady) return null; // every source failed: show nothing rather than a wrong "all caught up"

  return (
    <Card data-tour="dash-attention" padding={false} className={`${CARD_PAD} !rounded-2xl xl:col-span-2`}>
      <div className="mb-4">
        <h2 className="card-title">Needs Your Attention</h2>
        <p className="mt-0.5 text-meta text-slate-500">Pending reviews and issues to look at first</p>
      </div>
      {items.length === 0 && pending ? (
        <SkeletonRegion label="Loading tasks" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-200/80 p-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-36 max-w-full" />
              </div>
            </div>
          ))}
        </SkeletonRegion>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <p className="text-ui font-semibold text-slate-900">You&apos;re all caught up</p>
            <p className="text-meta text-slate-600">No candidates waiting for review, failed screenings or published jobs without applicants.</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ key, ...item }) => (
            <AttentionItem key={key} {...item} />
          ))}
        </div>
      )}
    </Card>
  );
}
