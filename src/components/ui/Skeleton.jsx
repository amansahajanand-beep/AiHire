// Loading placeholders that copy the shape of the real content (cards, tables, charts), so nothing jumps when the data arrives.
// Every group is announced once as "loading" for screen readers; the shimmer is switched off for prefers-reduced-motion.

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

/** Wraps a group of placeholders: one polite "loading" announcement instead of one per block. */
export function SkeletonRegion({ label = 'Loading', className = '', children, ...rest }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className} {...rest}>
      {children}
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Rows of an avatar, two text lines and a few short cells: the shape of the Candidates table (the Dashboard has its own, in components/dashboard/DashboardSkeletons.jsx). */
export function TableSkeleton({ rows = 8, cols = 5, rowClassName = 'h-[53px]', label = 'Loading' }) {
  return (
    <SkeletonRegion label={label} className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="flex items-center gap-4 px-5 h-10 border-y border-slate-300 bg-slate-100">
          {Array.from({ length: cols }, (_, i) => (
            <Skeleton key={i} className={`h-3 ${i === 0 ? 'w-40' : 'w-20 mx-auto'} ${i === 0 ? '' : 'flex-1 max-w-24'}`} />
          ))}
        </div>
        <div className="divide-y divide-slate-200">
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className={`flex items-center gap-4 px-5 ${rowClassName}`}>
              <div className="flex items-center gap-3 flex-[2] min-w-0">
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-2.5 w-40 max-w-full" />
                </div>
              </div>
              {Array.from({ length: cols - 1 }, (_, c) => (
                <div key={c} className="flex-1 flex justify-center">
                  <Skeleton className="h-5 w-16 rounded-md" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** A stack of white cards the size of the job cards on the Jobs page. */
export function JobListSkeleton({ count = 4, label = 'Loading jobs' }) {
  return (
    <SkeletonRegion label={label} className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-4 w-56 max-w-full" />
              <Skeleton className="h-3 w-80 max-w-full" />
            </div>
            <Skeleton className="h-6 w-20 rounded-md shrink-0" />
          </div>
          <div className="mt-5 flex flex-wrap gap-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Back button, title block and two cards: the candidate and job detail pages. */
export function DetailSkeleton({ label = 'Loading' }) {
  return (
    <SkeletonRegion label={label} className="space-y-6">
      <Skeleton className="h-10 w-44 rounded-xl" />
      <div className="flex items-center gap-4">
        <Skeleton className="w-16 h-16 rounded-full shrink-0" />
        <div className="space-y-2.5 flex-1">
          <Skeleton className="h-6 w-56 max-w-full" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-11/12" />
              <Skeleton className="h-3 w-9/12" />
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-24 w-24 rounded-full mx-auto" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-10/12" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** Compact rows with a title line and a trailing value: the activity feed. */
export function ListSkeleton({ rows = 5, label = 'Loading', className = '' }) {
  return (
    <SkeletonRegion label={label} className={`divide-y divide-slate-100 ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5">
          <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-48 max-w-full" />
            <Skeleton className="h-2.5 w-32" />
          </div>
          <Skeleton className="h-3 w-12 shrink-0" />
        </div>
      ))}
    </SkeletonRegion>
  );
}
