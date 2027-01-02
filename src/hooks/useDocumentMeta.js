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
 * `canonical: false`: the share tags get the address, but no canonical is added (the preview of a blog post, a private page too).
 * Optional `image` ({ url, type, width, height, alt }) sets the Open Graph / Twitter share image for pages that need their own.
 */
export default function useDocumentMeta({ title, description, path, image, canonical = true }) {
  useEffect(() => {
    const url = path === undefined ? null : `${SITE_URL}${path}`;
    // Dev server only: the share image tag points at this machine's own /public file (relative path), so clicking the link in
    // DevTools opens the local image, as the live link does after deploy. The production build keeps the full https://hirescop.com URL.
    const shareUrl = image && import.meta.env.DEV ? image.url.replace(/^https:\/\/hirescop\.com(?=\/)/, '') : image?.url;
    const undo = [
      setTag('meta[name="description"]', meta('name', 'description'), 'content', description),
      url && canonical && setTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', url),
      setTag('meta[property="og:title"]', meta('property', 'og:title'), 'content', title),
      setTag('meta[property="og:description"]', meta('property', 'og:description'), 'content', description),
      url && setTag('meta[property="og:url"]', meta('property', 'og:url'), 'content', url),
      // Twitter / X card: same page URL, title and description as the Open Graph tags.
      setTag('meta[name="twitter:title"]', meta('name', 'twitter:title'), 'content', title),
      setTag('meta[name="twitter:description"]', meta('name', 'twitter:description'), 'content', description),
      url && setTag('meta[name="twitter:url"]', meta('name', 'twitter:url'), 'content', url),
      ...(image ? [
        ['meta[property="og:image"]', 'property', 'og:image', shareUrl],
        ['meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', shareUrl],
        ['meta[property="og:image:type"]', 'property', 'og:image:type', image.type],
        ['meta[property="og:image:width"]', 'property', 'og:image:width', image.width],
        ['meta[property="og:image:height"]', 'property', 'og:image:height', image.height],
        ['meta[property="og:image:alt"]', 'property', 'og:image:alt', image.alt],
        ['meta[name="twitter:image"]', 'name', 'twitter:image', shareUrl],
        ['meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', image.alt],
      ].map(([selector, key, name, value]) => value != null && setTag(selector, meta(key, name), 'content', value)) : []),
    ].filter(Boolean);
    return () => {
      undo.forEach((fn) => fn());
    };
  }, [title, description, path, image, canonical]);
}
