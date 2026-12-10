import { useEffect } from 'react';
import { SITE_URL } from '../config/site';

function setTag(selector, create, attr, value) {
  let el = document.head.querySelector(selector);
  const existed = Boolean(el);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  const previous = el.getAttribute(attr);
  el.setAttribute(attr, value);
  return () => {
    if (existed) el.setAttribute(attr, previous ?? '');
    else el.remove();
  };
}

const meta = (key, name) => () => {
  const el = document.createElement('meta');
  el.setAttribute(key, name);
  return el;
};

/**
 * Sets the meta description, canonical URL and the matching Open Graph tags while a page is
 * mounted, and puts the previous values back when it unmounts. Without a `path` no canonical or URL tags are touched
 * (used for private pages, which must not get a canonical). The tab <title> itself is set by <RouteTitle>
 * (src/config/routeTitles.js), earlier, so it is not touched here.
 */
export default function useDocumentMeta({ title, description, path }) {
  useEffect(() => {
    const url = path === undefined ? null : `${SITE_URL}${path}`;
    const undo = [
      setTag('meta[name="description"]', meta('name', 'description'), 'content', description),
      url && setTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', url),
      setTag('meta[property="og:title"]', meta('property', 'og:title'), 'content', title),
      setTag('meta[property="og:description"]', meta('property', 'og:description'), 'content', description),
      url && setTag('meta[property="og:url"]', meta('property', 'og:url'), 'content', url),
      // Twitter / X card: same page URL, title and description as the Open Graph tags.
      setTag('meta[name="twitter:title"]', meta('name', 'twitter:title'), 'content', title),
      setTag('meta[name="twitter:description"]', meta('name', 'twitter:description'), 'content', description),
      url && setTag('meta[name="twitter:url"]', meta('name', 'twitter:url'), 'content', url),
    ].filter(Boolean);
    return () => {
      undo.forEach((fn) => fn());
    };
  }, [title, description, path]);
}
