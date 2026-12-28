import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import Card, { CardHeader } from '../ui/Card';
import PeriodTabs, { PERIODS_WITH_ALL } from './PeriodTabs';
import { withPeriodRanges } from '../../utils/chartPeriods';
import { BarChart3 } from 'lucide-react';
import { ChartAreaSkeleton } from './DashboardSkeletons';
import { CARD_PAD, periodTabId } from './dashStyles';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchScreeningOverview, fetchHiringPipeline } from '../../store/slices/dashboardSlice';

const CHART_PANEL_ID = 'chart-period-panel';
const PERIOD_WORD = { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly', all: 'all time, yearly' };

const SERIES = [
  { key: 'screened', name: 'Screened', color: '#7C6AE8', fillId: 'fillScreened' },
  { key: 'shortlisted', name: 'Shortlisted', color: '#2FA66E', fillId: 'fillShortlisted' },
  { key: 'review', name: 'Human Review', color: '#E7A100', fillId: 'fillReview' },
  { key: 'rejected', name: 'Rejected', color: '#E5484D', fillId: 'fillRejected' },
];

const TICK = { fontSize: 12, fill: '#6E6E7E', fontFamily: 'JetBrains Mono, monospace' };
// Date ranges are longer than day names, so they use the narrower page font at a smaller size.
const RANGE_TICK = { fontSize: 10, fontFamily: 'Inter, system-ui, sans-serif' };
const BAR_GAP = 2;
// A small count beside a large one would be under a pixel tall: the group would look off its date with the bar missing.
const MIN_BAR = 5;

// Week and month ticks show the start and end date, day and year ticks the label: always on one line.
// Day ticks add the year when the axis is wide enough for 14 full dates; narrower cards keep it in the tooltip.
function PeriodTick({ x, y, width, payload, points }) {
  const point = points.find((p) => p.label === payload.value);
  const withYear = points.length === 14 && width / points.length >= 62;
  return (
    <text x={x} y={y} dy="0.71em" textAnchor="middle" {...TICK} {...(point?.range || point?.title ? RANGE_TICK : null)}>
      {point?.range || (withYear ? point?.title : payload.value)}
    </text>
  );
}

// The width each date needs so one-line labels never overlap; narrower cards scroll sideways.
const slotWidth = (points) => (points.length === 8 ? 64 : points.length === 12 ? 43 : points.length === 14 ? 37 : 44);

// A grouped chart keeps a place for every series, so a lone bar would sit off to one side of its date. Draw only the
// series that have a value, centred on the date.
function CenteredBar({ x, y, width, height, fill, payload, seriesKey, keys }) {
  const shown = keys.filter((key) => payload[key]);
  const place = shown.indexOf(seriesKey);
  if (place < 0 || !(height > 0) || !(width > 0)) return null;
  const step = width + BAR_GAP;
  const groupCentre = x + width / 2 + ((keys.length - 1) / 2 - keys.indexOf(seriesKey)) * step;
  const left = groupCentre + (place - (shown.length - 1) / 2) * step - width / 2;
  const tall = Math.max(height, MIN_BAR);
  const bottom = y + height;
  const top = bottom - tall;
  const r = Math.min(4, width / 2, tall);
  return (
    <path
      className="recharts-rectangle"
      data-series={seriesKey}
      fill={fill}
      d={`M${left},${bottom}V${top + r}Q${left},${top} ${left + r},${top}H${left + width - r}Q${left + width},${top} ${left + width},${top + r}V${bottom}Z`}
    />
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg">
      <p className="text-meta font-semibold text-slate-500 mb-1.5">{payload[0].payload.title || label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-6 text-ui">
            <span className="flex items-center gap-2 text-slate-600">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ScreeningChart() {
  const dispatch = useAppDispatch();
  const data = useAppSelector((s) => s.dashboard.overview);
  const status = useAppSelector((s) => s.dashboard.overviewStatus);
  const fetchedAt = useAppSelector((s) => s.dashboard.overviewFetchedAt);
  const period = useAppSelector((s) => s.dashboard.overviewPeriod);
  // Bars grow in once; visitors who prefer reduced motion get them drawn at full height.
  const [reduceMotion] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  // null = every series; otherwise only that series (click a legend item to isolate it, click again to reset)
  const [focus, setFocus] = useState(null);
  const loading = status === 'loading' && !fetchedAt;
  const refreshing = status === 'loading' && !!fetchedAt;

  const chartData = useMemo(
    () =>
      withPeriodRanges((data || []).map((point) => ({
        label: point.month,
        screened: Number(point.screened) || 0,
        shortlisted: Number(point.shortlisted) || 0,
        review: Number(point.review) || 0,
        rejected: Number(point.rejected) || 0,
      }))),
    [data]
  );

  const visible = SERIES.filter((s) => !focus || s.key === focus);
  const hasData = chartData.some((d) => SERIES.some((s) => d[s.key]));
  const totals = Object.fromEntries(SERIES.map((series) => [series.key, chartData.reduce((sum, d) => sum + d[series.key], 0)]));
  const peak = Math.max(4, ...chartData.flatMap((d) => visible.map((s) => d[s.key])));
  const maxY = Math.ceil(peak / 4) * 4; // four even gridline steps
  const yTicks = [0, 1, 2, 3, 4].map((i) => (maxY / 4) * i);

  useEffect(() => {
    dispatch(fetchScreeningOverview({ period }));
  }, [dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  const changePeriod = (next) => {
    if (next === period) return;
    dispatch(fetchScreeningOverview({ period: next }));
    dispatch(fetchHiringPipeline({ period: next })); // the Hiring Pipeline follows the same range
  };

  return (
    <Card data-tour="dash-chart" padding={false} className={`${CARD_PAD} !rounded-2xl h-full flex flex-col`}>
      <CardHeader
        title="Candidate Screening Overview"
        subtitle="Candidate movement through screening"
        className="flex-wrap gap-x-3 gap-y-3"
        as="h2"
        action={
          <PeriodTabs label="Screening chart period" idPrefix="chart-period" panelId={CHART_PANEL_ID} value={period} onChange={changePeriod} options={PERIODS_WITH_ALL} />
        }
      />

      {/* The tab panel: the totals, the plot and its text alternative all change with the selected period. */}
      <div role="tabpanel" id={CHART_PANEL_ID} aria-labelledby={periodTabId('chart-period', period)} className="flex-1 flex flex-col min-h-0">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        {SERIES.map((series) => {
          const dimmed = focus && focus !== series.key;
          return (
            <button
              key={series.key}
              type="button"
              onClick={() => setFocus(focus === series.key ? null : series.key)}
              title={focus === series.key ? 'Show all' : `Show only ${series.name}`}
              className={`text-left transition-opacity ${dimmed ? 'opacity-40' : ''}`}
            >
              <span className="flex items-center gap-1.5 text-meta text-slate-600">
                <span className="w-2 h-2 rounded-[3px]" style={{ backgroundColor: series.color }} />
                {series.name}
              </span>
              <span className="relative block text-kpi font-semibold tracking-tight tabular-nums text-slate-900 mt-1.5">
                {loading ? (
                  <>
                    <span className="invisible">000</span>
                    <span aria-hidden="true" className="skeleton absolute inset-x-0 inset-y-1.5" />
                  </>
                ) : (
                  totals[series.key]
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* The plot fills the card. On a very narrow screen it keeps ~44px per period and scrolls sideways inside the card
          (the page itself never scrolls), so the grouped bars never shrink to slivers. */}
      <div className={`mt-4 flex-1 min-h-[280px] flex flex-col overflow-x-auto overflow-y-hidden transition-opacity ${refreshing ? 'opacity-50' : ''}`}>
        {loading ? (
          <div className="flex-1 min-h-[280px]"><ChartAreaSkeleton label="Loading chart" /></div>
        ) : !hasData ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10">
            <div className="w-14 h-14 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center mb-4">
              <BarChart3 className="w-6 h-6 text-slate-400" strokeWidth={1.8} />
            </div>
            <p className="text-ui text-slate-500">No screening activity in this period.</p>
            <p className="text-meta text-slate-500 mt-1">Upload resumes or try a wider range.</p>
          </div>
        ) : (
          <div
            role="group"
            aria-label="Bar chart of candidate screening results by period. The same values are listed in the table that follows."
            className="flex-1 min-h-[280px]"
            style={{ minWidth: chartData.length * slotWidth(chartData) + 40 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={BAR_GAP} barCategoryGap="10%">
                <CartesianGrid stroke="#ECECF1" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={<PeriodTick points={chartData} />}
                  height={30}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  interval={chartData[0]?.title ? 0 : 'preserveStartEnd'}
                />
                <YAxis
                  width={34}
                  tick={{ fontSize: 12, fill: '#6E6E7E', fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, maxY]}
                  ticks={yTicks}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(124,106,232,0.07)', radius: 6 }} />
                {visible.map((series) => (
                  <Bar
                    key={series.key}
                    dataKey={series.key}
                    name={series.name}
                    fill={series.color}
                    shape={(bar) => <CenteredBar {...bar} seriesKey={series.key} keys={visible.map((s) => s.key)} />}
                    maxBarSize={26}
                    isAnimationActive={!reduceMotion}
                    animationDuration={500}
                    animationEasing="ease-out"
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Text alternative for the bars: the same chartData as a table, so every value can be read without the bars or tooltips. */}
      {!loading && hasData && (
        <div className="sr-only">
          <table>
            <caption>
              {`Candidate screening by period, ${PERIOD_WORD[period] || period} view. Totals: ${SERIES.map((s) => `${s.name} ${totals[s.key]}`).join(', ')}.`}
            </caption>
            <thead>
              <tr>
                <th scope="col">Period</th>
                {SERIES.map((s) => (
                  <th key={s.key} scope="col">{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chartData.map((d) => (
                <tr key={d.label}>
                  <th scope="row">{d.title || d.label}</th>
                  {SERIES.map((s) => (
                    <td key={s.key}>{d[s.key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </Card>
  );
}
