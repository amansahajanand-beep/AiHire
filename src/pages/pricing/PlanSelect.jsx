import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Custom plan dropdown (WAI-ARIA listbox pattern): button + floating list. Arrow keys / Home / End move, Enter or Space
 * selects, Escape and outside click close. Replaces the native <select>.
 */
export default function PlanSelect({ plans, value, onChange }) {
  const uid = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selectedIndex = Math.max(0, plans.findIndex((p) => p.id === value));
  const selected = plans[selectedIndex];
  const optionId = (i) => `${uid}-opt-${i}`;

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const choose = (i) => {
    onChange(plans[i].id);
    close();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  const onKeyDown = (e) => {
    const last = plans.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) openList();
        else setActive((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) openList();
        else setActive((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        if (open) { e.preventDefault(); setActive(0); }
        break;
      case 'End':
        if (open) { e.preventDefault(); setActive(last); }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (open) choose(active);
        else openList();
        break;
      case 'Escape':
        if (open) { e.preventDefault(); close(); }
        break;
      case 'Tab':
        if (open) setOpen(false);
        break;
      default:
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-label="Choose plan"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-activedescendant={open ? optionId(active) : undefined}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onKeyDown}
        className={`inline-flex h-10 min-w-[128px] items-center justify-between gap-3 rounded-xl border bg-white pl-3.5 pr-3 text-[14px] font-semibold text-slate-900 shadow-[0_2px_8px_-2px_rgba(107,71,230,0.18)] transition-[border-color,box-shadow] duration-200 hover:border-indigo-400 hover:shadow-[0_4px_12px_-4px_rgba(107,71,230,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 motion-reduce:transition-none ${open ? 'border-indigo-500' : 'border-indigo-300'}`}
      >
        <span>{selected.name}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <ul
        id={`${uid}-list`}
        role="listbox"
        aria-label="Plans"
        tabIndex={-1}
        className={`absolute right-0 top-full z-30 mt-1.5 w-[min(9.5rem,calc(100vw-3rem))] origin-top-right rounded-xl border border-indigo-100 bg-white p-1 shadow-[0_16px_40px_-12px_rgba(79,70,229,0.28),0_2px_6px_rgba(18,18,28,0.06)] transition-[opacity,transform,visibility] duration-150 ease-out motion-reduce:transition-none ${
          open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-95 opacity-0'
        }`}
      >
        {plans.map((p, i) => {
          const isSelected = p.id === value;
          return (
            <li
              key={p.id}
              id={optionId(i)}
              role="option"
              aria-selected={isSelected}
              onClick={() => choose(i)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 transition-colors duration-150 ${
                isSelected ? 'bg-indigo-50' : active === i ? 'bg-slate-50' : ''
              } ${open && active === i ? 'ring-1 ring-inset ring-indigo-200' : ''}`}
            >
              <span className="min-w-0 text-[13px] font-semibold text-slate-900">{p.name}</span>
              {isSelected && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-indigo-600" strokeWidth={2.5} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
