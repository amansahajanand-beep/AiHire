import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import useActiveHeading from '../../hooks/useActiveHeading';

const link = 'block text-slate-700 hover:text-indigo-700 aria-[current]:text-indigo-700';

/**
 * "On this page": the main headings (H2), and behind the arrow beside one the smaller headings (H3) below it. The heading the reader
 * has reached is marked. `items`: [{ id, text, parts: [{ id, text }] }].
 */
export default function Contents({ items }) {
  const active = useActiveHeading(items.flatMap(({ id, parts }) => [id, ...parts.map((part) => part.id)]).join(' '));
  const [open, setOpen] = useState([]);
  const list = useRef(null);

  // A long list has its own scroll bar: keep the marked heading in sight.
  useEffect(() => {
    const box = list.current.closest('[data-contents-scroll]');
    const mark = [...list.current.querySelectorAll('[aria-current]')].at(-1);
    if (!box || !mark) return;
    const { top, bottom } = mark.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    if (top < frame.top) box.scrollTop -= frame.top - top + 40;
    else if (bottom > frame.bottom) box.scrollTop += bottom - frame.bottom + 40;
  }, [active]);

  return (
    <ul ref={list} className="border-l border-slate-200">
      {items.map(({ id, text, parts }) => {
        const here = id === active || parts.some((part) => part.id === active);
        const shown = open.includes(id);
        return (
          <li key={id}>
            <div className={`-ml-px flex items-start rounded-r-lg border-l-2 ${here ? 'border-indigo-600 bg-indigo-50' : 'border-transparent hover:border-indigo-300'}`}>
              <a href={`#${id}`} aria-current={here ? 'location' : undefined} className={`${link} min-w-0 flex-1 py-1.5 pl-4 pr-1 text-[13.5px] leading-snug [overflow-wrap:anywhere]`}>{text}</a>
              {parts.length > 0 && (
                <button type="button" onClick={() => setOpen(shown ? open.filter((x) => x !== id) : [...open, id])} aria-expanded={shown} aria-label={`Headings under "${text}"`}
                  className="m-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-indigo-100 hover:text-indigo-700">
                  <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${shown ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              )}
            </div>
            {shown && (
              <ul className="mb-1.5 pl-4">
                {parts.map((part) => (
                  <li key={part.id}><a href={`#${part.id}`} aria-current={part.id === active ? 'location' : undefined} className={`${link} border-l border-slate-200 py-1 pl-3 text-[12.5px] leading-snug [overflow-wrap:anywhere] aria-[current]:border-indigo-600`}>{part.text}</a></li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
