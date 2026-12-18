// Loading placeholders for the Dashboard cards. Each one copies the box model of the loaded component
// (same paddings, row heights, column widths and header band), so nothing jumps when the data arrives.
// They reuse the shared shimmer and the single "loading" announcement for screen readers; the shimmer
// is switched off for prefers-reduced-motion in index.css.
import { Skeleton, SkeletonRegion } from '../ui/Skeleton';
import { CARD_PAD_X } from './dashStyles';

/** Column widths of the Recent Candidates table (kept in step with its <colgroup>). */
const CANDIDATE_COLS = 'grid-cols-[36fr_12fr_26fr_16fr_56px]';

/** Y-axis labels, gridlines and X-axis labels: the plot area of the screening chart. */
export function ChartAreaSkeleton({ label = 'Loading chart' }) {
  return (
    <SkeletonRegion label={label} className="h-full flex flex-col pt-2">
      <div className="flex-1 flex flex-col justify-between">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="h-2.5 w-6 shrink-0" />
            <div className="h-px flex-1 bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between pl-8 pr-1">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-2.5 w-8" />
        ))}
      </div>
    </SkeletonRegion>
  );
}

/** A label and count on one line with a bar underneath: the rows of the Hiring Pipeline. */
export function PipelineSkeleton({ bars = 5, label = 'Loading pipeline' }) {
  return (
    <SkeletonRegion label={label} className="flex-1 flex flex-col justify-evenly gap-3 pb-1">
      {Array.from({ length: bars }, (_, i) => (
        <div key={i}>
          <div className="flex h-5 items-center justify-between gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3.5 w-10" />
          </div>
          <div aria-hidden="true" className="mt-1.5 h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="skeleton h-full rounded-full" style={{ width: `${92 - i * 14}%` }} />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** The Recent Candidates table: the faint header band, then rows that stretch to fill the card. */
export function RecentCandidatesSkeleton({ rows = 5, label = 'Loading candidates' }) {
  return (
    <SkeletonRegion label={label} className="flex-1 flex flex-col">
      {/* phones: the stacked candidate rows */}
      <div className="sm:hidden border-t border-slate-300 divide-y divide-slate-200">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className={`${CARD_PAD_X} py-3.5 flex items-center gap-3`}>
            <Skeleton className="w-9 h-9 rounded-full shrink-0" />
            <div className="flex-1 min-w-0 space-y-1.5">
              <Skeleton className="h-3 w-32 max-w-full" />
              <Skeleton className="h-2.5 w-24 max-w-full" />
              <Skeleton className="h-6 w-28 max-w-full rounded-md" />
            </div>
            <Skeleton className="h-4 w-9 shrink-0" />
          </div>
        ))}
      </div>
      <div className="hidden sm:flex flex-1 flex-col overflow-x-auto">
      <div className="min-w-[640px] flex-1 flex flex-col">
        <div className={`grid ${CANDIDATE_COLS} items-center h-[38px] border-y border-slate-300 bg-slate-100`}>
          <div className={`${CARD_PAD_X} flex justify-center self-stretch items-center border-r border-slate-300`}><Skeleton className="h-2.5 w-16" /></div>
          <div className="px-4 flex justify-center self-stretch items-center border-r border-slate-300"><Skeleton className="h-2.5 w-14" /></div>
          <div className="px-4 flex justify-center self-stretch items-center border-r border-slate-300"><Skeleton className="h-2.5 w-20" /></div>
          <div className="px-4 flex justify-center"><Skeleton className="h-2.5 w-16" /></div>
          <div />
        </div>
        <div className="flex-1 flex flex-col divide-y divide-slate-200">
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className={`grid ${CANDIDATE_COLS} items-center flex-1 min-h-[61px]`}>
              <div className={`${CARD_PAD_X} flex items-center gap-3 min-w-0 self-stretch border-r border-slate-200`}>
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <Skeleton className="h-3 w-28 max-w-full" />
                  <Skeleton className="h-2.5 w-20 max-w-full" />
                </div>
              </div>
              <div className="px-4 flex justify-center items-center self-stretch border-r border-slate-200"><Skeleton className="h-3.5 w-9" /></div>
              <div className="px-4 flex justify-center items-center self-stretch border-r border-slate-200"><Skeleton className="h-6 w-28 max-w-full rounded-md" /></div>
              <div className="px-4 flex justify-center"><Skeleton className="h-3 w-16" /></div>
              <div className="px-3 flex justify-end"><Skeleton className="w-8 h-8 rounded-lg" /></div>
            </div>
          ))}
        </div>
      </div>
      </div>
    </SkeletonRegion>
  );
}

/** Bordered job cards (icon, title, code, count line, share bar): the Top Jobs list. */
export function TopJobsSkeleton({ rows = 6, label = 'Loading jobs' }) {
  return (
    <SkeletonRegion label={label}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="w-full rounded-xl border border-slate-200/80 bg-white p-3">
            <div className="flex items-center gap-2.5">
              <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-40 max-w-full" />
                <Skeleton className="h-2.5 w-20" />
              </div>
            </div>
            <Skeleton className="mt-2.5 block h-[22px] w-16 rounded-md" />
            <div className="mt-3 flex h-4 items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-8" />
            </div>
            <div aria-hidden="true" className="mt-1.5 h-1 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
