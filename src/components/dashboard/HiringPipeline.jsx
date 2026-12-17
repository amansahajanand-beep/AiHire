import { useEffect, useMemo, useState } from 'react';
import Card, { CardHeader } from '../ui/Card';
import { PipelineSkeleton } from './DashboardSkeletons';
import { CARD_PAD, periodTabId } from './dashStyles';
import PeriodTabs, { PERIODS } from './PeriodTabs';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchHiringPipeline, fetchScreeningOverview } from '../../store/slices/dashboardSlice';

const PIPELINE_PANEL_ID = 'pipeline-period-panel';
const PIPELINE_PERIODS = [{ id: 'all', label: 'All' }, ...PERIODS];

// The same colours the screening chart uses for the same outcomes (violet screened, amber review, green shortlisted,
// red rejected), so a colour means one thing on the whole Dashboard. A stage name that is not listed keeps the
// colour the API sent.
const STAGE_COLORS = {
  'Profile Run': '#5B47D6',
  Screened: '#7C6AE8',
  'Human Review': '#E7A100',
  Shortlisted: '#2FA66E',
  Rejected: '#E5484D',
};

export default function HiringPipeline() {
  const dispatch = useAppDispatch();
  const stages = useAppSelector((s) => s.dashboard.pipeline);
  const status = useAppSelector((s) => s.dashboard.pipelineStatus);
  const fetchedAt = useAppSelector((s) => s.dashboard.pipelineFetchedAt);
  const period = useAppSelector((s) => s.dashboard.pipelinePeriod);
  const loading = status === 'loading' && !fetchedAt;
  const refreshing = status === 'loading' && !!fetchedAt;
  // The bars are drawn at zero width first and then grow to their value, so they animate in once the rows exist.
  const [grown, setGrown] = useState(false);

  useEffect(() => {
    dispatch(fetchHiringPipeline({ period }));
  }, [dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (loading) return undefined;
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, [loading]);

  const changePeriod = (next) => {
    if (next === period) return;
    dispatch(fetchHiringPipeline({ period: next }));
    // The screening chart follows the same range. It has no "All" view, so choosing All leaves it as it is.
    if (next !== 'all') dispatch(fetchScreeningOverview({ period: next }));
  };

  const maxCount = useMemo(
    () => Math.max(1, ...stages.map((s) => s.count || 0)),
    [stages]
  );

  const total = stages[0]?.count || 0;

  return (
    <Card data-tour="dash-pipeline" padding={false} className={`${CARD_PAD} !rounded-2xl h-full flex flex-col`}>
      <CardHeader title="Hiring Pipeline" subtitle="Profiles at each screening stage" className="!mb-3" as="h2" />
      <PeriodTabs
        label="Hiring pipeline period"
        idPrefix="pipeline-period"
        panelId={PIPELINE_PANEL_ID}
        value={period}
        onChange={changePeriod}
        options={PIPELINE_PERIODS}
        stretch
      />
      {/* The tab panel: the total and the stage bars change with the selected period. */}
      <div role="tabpanel" id={PIPELINE_PANEL_ID} aria-labelledby={periodTabId('pipeline-period', period)} className="flex-1 flex flex-col min-h-0">
      <p className="mt-4 mb-4 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <span className="relative text-kpi font-bold tracking-tight tabular-nums text-slate-900">
          {loading ? (
            <>
              <span className="invisible">000</span>
              <span aria-hidden="true" className="skeleton absolute inset-0" />
            </>
          ) : (
            total
          )}
        </span>
        <span className="text-meta text-slate-500">profiles in pipeline</span>
        {period === 'day' && (
          <span className="ml-auto inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-meta font-semibold text-indigo-700">
            Today · {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        )}
      </p>

      {loading ? (
        <PipelineSkeleton bars={5} label="Loading pipeline" />
      ) : stages.length === 0 ? (
        <div className="py-16 text-center text-ui text-slate-500">No pipeline data for this period.</div>
      ) : (
        <div className={`flex-1 flex flex-col justify-evenly gap-3 pb-1 transition-opacity ${refreshing ? 'opacity-50' : ''}`}>
          {stages.map((stage) => {
            const pct = maxCount ? Math.round(((stage.count || 0) / maxCount) * 100) : 0;
            const color = STAGE_COLORS[stage.stage] || stage.color || '#7C6AE8';
            return (
              <div key={stage.stage}>
                <div className="flex h-5 items-center justify-between gap-3">
                  <p className="flex items-center gap-2 min-w-0 text-ui font-medium text-slate-700">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                    <span className="truncate">{stage.stage}</span>
                  </p>
                  <p className="shrink-0 text-ui font-semibold tabular-nums text-slate-900">
                    {stage.count}
                    <span className="ml-1.5 font-mono text-meta font-normal text-slate-500">{pct}%</span>
                  </p>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-slate-100 overflow-hidden" role="presentation">
                  <div
                    className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
                    style={{
                      width: grown ? `${pct}%` : '0%',
                      minWidth: grown && pct ? 6 : 0,
                      background: `linear-gradient(90deg, ${color}CC 0%, ${color} 100%)`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </Card>
  );
}
