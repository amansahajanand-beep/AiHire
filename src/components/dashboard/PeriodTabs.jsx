import { periodTabId } from './dashStyles';

export const PERIODS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

export const PERIODS_WITH_ALL = [{ id: 'all', label: 'All' }, ...PERIODS];

/**
 * Period selector with the WAI-ARIA tabs pattern: a named tablist, one tab per option (id + aria-controls), roving
 * tabindex (only the selected tab is in the Tab order), and Left / Right / Home / End to move between tabs.
 * Moving with the arrow keys selects the tab exactly like clicking it, so the data refetches as before.
 * `panelId` is the id of the `role="tabpanel"` element the tabs control; `idPrefix` keeps the tab ids unique per instance.
 */
export default function PeriodTabs({
  value,
  onChange,
  options = PERIODS,
  stretch = false,
  label = 'Time period',
  idPrefix = 'period',
  panelId,
}) {
  const onKeyDown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const current = options.findIndex((opt) => opt.id === value);
    const last = options.length - 1;
    let next;
    if (e.key === 'ArrowRight') next = current >= last ? 0 : current + 1;
    else if (e.key === 'ArrowLeft') next = current <= 0 ? last : current - 1;
    else if (e.key === 'Home') next = 0;
    else next = last;
    e.preventDefault();
    onChange(options[next].id);
    e.currentTarget.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      className={`${stretch ? 'flex w-full' : 'inline-flex'} max-w-full rounded-xl bg-slate-100 p-1 border border-slate-200/70`}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          id={periodTabId(idPrefix, opt.id)}
          type="button"
          role="tab"
          aria-selected={value === opt.id}
          aria-controls={panelId}
          tabIndex={value === opt.id ? 0 : -1}
          onClick={() => onChange(opt.id)}
          className={`${stretch ? 'flex-1' : ''} min-w-0 inline-flex items-center justify-center px-1.5 min-[400px]:px-3 py-1 min-h-10 sm:min-h-8 text-meta min-[400px]:text-meta font-medium rounded-lg border transition-all duration-150 active:translate-y-px ${
            value === opt.id
              ? 'bg-white text-slate-900 border-slate-200 shadow-[0_2px_0_#d9d9e3,0_6px_12px_-6px_rgba(18,18,28,0.25)] active:shadow-[0_0_0_#d9d9e3]'
              : 'border-transparent text-slate-500 hover:bg-white/70 hover:border-slate-200 hover:text-slate-800 hover:-translate-y-px hover:shadow-[0_2px_0_#e4e4ea] active:shadow-none'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
