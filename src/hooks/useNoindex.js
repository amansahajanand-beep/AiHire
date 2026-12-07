import { useEffect } from 'react';
import useWithoutHeadTags from './useWithoutHeadTags';

/* The "Open Graph / Facebook / LinkedIn" comment in index.html: the noindex tag goes right above it. */
const findOpenGraphComment = () =>
  [...document.head.childNodes].find((n) => n.nodeType === Node.COMMENT_NODE && /Open Graph/i.test(n.nodeValue));

/* Replaces the site-wide robots tag with a single `noindex` tag while the page is open. */
export default function useNoindex() {
  useWithoutHeadTags('meta[name="robots"]');
  useEffect(() => {
    const el = document.createElement('meta');
    el.name = 'robots';
    el.content = 'noindex';
    document.head.insertBefore(el, findOpenGraphComment() ?? null);
    return () => el.remove();
  }, []);
}
