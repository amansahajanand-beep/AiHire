import { useEffect, useState } from 'react';

const REACHED = 160; // px from the top of the window: just below the site header, where a heading stops after a click on its link

/** The id of the heading the reader has reached, out of `ids` (one string, separated by spaces, in page order). '' above the first. */
export default function useActiveHeading(ids) {
  const [active, setActive] = useState('');
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const headings = ids.split(' ').map((id) => document.getElementById(id)).filter(Boolean);
      // At the very end of the page a short last part cannot come any higher.
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setActive((atEnd ? headings : headings.filter((h) => h.getBoundingClientRect().top <= REACHED)).at(-1)?.id || '');
    };
    const queue = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue); };
  }, [ids]);
  return active;
}
