import { useEffect, useRef, useState } from 'react';
import { StickyNote } from 'lucide-react';
import { reviewLabel } from '../../utils/helpers';

/** The human decision; hovering shows the recruiter's note (the reason) when there is one. */
export default function HumanReviewLabel({ evaluation, note, className = 'text-ui text-slate-600' }) {
  const [pos, setPos] = useState(null);
  const closing = useRef(null);
  useEffect(() => () => clearTimeout(closing.current), []);
  const label = reviewLabel(evaluation, note);
  const text = (note || '').trim();

  if (!text) return <span className={className}>{label}</span>;

  // position: fixed so the popover is not clipped by the table's horizontal scroll container
  const show = (e) => {
    clearTimeout(closing.current);
    if (pos) return; // already open: moving into it must not move it
    const r = e.currentTarget.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - 24);
    // Open downwards, or upwards when there is more room there, and never taller than the room that is left.
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 240 && above > below;
    setPos({
      left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)),
      width,
      maxHeight: Math.min(320, up ? above : below),
      ...(up ? { bottom: window.innerHeight - r.top + 2 } : { top: r.bottom + 2 }),
    });
  };
  // A short wait before closing, so the mouse can travel from the label into the note and scroll it.
  const hide = () => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setPos(null), 300);
  };

  return (
    <span
      className="inline-flex items-center gap-1 cursor-help"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => { if (e.key === 'Escape') setPos(null); }}
      tabIndex={0}
    >
      <span className={`${className} underline decoration-dotted decoration-slate-300 underline-offset-4`}>
        {label}
      </span>
      <StickyNote className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
      {pos && (
        <span
          role="tooltip"
          style={pos}
          className="fixed z-[100] cursor-auto overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white p-3 text-left shadow-lg"
        >
          <span className="block text-label font-semibold uppercase tracking-wide text-slate-500 mb-1">Note</span>
          <span className="block text-ui text-slate-700 whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</span>
        </span>
      )}
    </span>
  );
}
