import { useId, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import useClickOutside from '../../hooks/useClickOutside';
import { RANGE_OPTIONS } from '../../utils/activityRange';

const IST = 'Asia/Kolkata';
const fmtDay = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST });
const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: IST });

/**
 * The date-range chip on the Hiring Activity page, now a menu: All time, Today, This week, This month, Since purchase
 * (when the account has bought a plan) or custom dates. `label` is what the chip shows; `range` is { id, from, to }.
 */
export default function ActivityRangePicker({ range, onChange, label, purchaseDate = null, align = 'right', tour = false }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  useClickOutside(wrapRef, () => setOpen(false), open);

  const options = RANGE_OPTIONS.filter((o) => o.id !== 'purchase' || purchaseDate);
  const active = range.id !== 'all';
  const today = todayIst();

  const choose = (id) => {
    onChange({ id, from: id === 'custom' ? range.from : '', to: id === 'custom' ? range.to : '' });
    if (id !== 'custom') setOpen(false); // custom stays open so the two dates can be filled in
  };

  const focusItem = (step) => {
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitemradio"]') || [])];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement);
    items[(at + step + items.length) % items.length].focus();
  };
  const onMenuKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(-1); }
  };

  return (
    <div ref={wrapRef} className="relative inline-block" data-tour={tour ? 'activity-range' : undefined}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Date range: ${label}. Change`}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-2 px-3 h-9 border rounded-xl text-meta font-mono shadow-[0_1px_2px_rgba(18,18,28,0.04)] transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 ${
          active ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Calendar className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-500'}`} strokeWidth={1.8} />
        <span>{label}</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${active ? 'text-indigo-600' : 'text-slate-500'}`} strokeWidth={2} />
      </button>

      {open && (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-label="Choose a date range"
          onKeyDown={onMenuKeyDown}
          className={`absolute z-30 mt-2 w-[270px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_32px_-12px_rgba(18,18,28,0.28)] ${align === 'left' ? 'left-0' : 'right-0'}`}
        >
          {options.map((opt) => {
            const selected = range.id === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                autoFocus={selected}
                onClick={() => choose(opt.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 min-h-10 text-left text-ui focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  selected ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{opt.label}</span>
                <span className="flex items-center gap-2">
                  {opt.id === 'purchase' && <span className="font-mono text-meta font-normal text-slate-500">{fmtDay(purchaseDate)}</span>}
                  {selected && <Check className="w-4 h-4 shrink-0" strokeWidth={2.2} />}
                </span>
              </button>
            );
          })}

          {range.id === 'custom' && (
            <div className="mt-1 grid grid-cols-2 gap-2 border-t border-slate-100 px-2 pb-2 pt-3">
              <label className="flex flex-col gap-1 text-meta font-medium text-slate-500">
                From
                <input
                  type="date"
                  value={range.from}
                  max={range.to || today}
                  onChange={(e) => onChange({ ...range, from: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-meta text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </label>
              <label className="flex flex-col gap-1 text-meta font-medium text-slate-500">
                To
                <input
                  type="date"
                  value={range.to}
                  min={range.from || undefined}
                  max={today}
                  onChange={(e) => onChange({ ...range, to: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-meta text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
