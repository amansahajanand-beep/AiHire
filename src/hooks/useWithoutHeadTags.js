import { useEffect } from 'react';

/* Takes site-wide head tags (JSON-LD structured data, meta keywords from index.html) out of the page while it is open, and puts them back on leave. */
export default function useWithoutHeadTags(selector, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const removed = [...document.head.querySelectorAll(selector)].map((el) => ({
      el,
      next: el.nextSibling,
    }));
    removed.forEach(({ el }) => el.remove());
    return () => removed.forEach(({ el, next }) => document.head.insertBefore(el, next && next.parentNode === document.head ? next : null));
  }, [selector, enabled]);
}
