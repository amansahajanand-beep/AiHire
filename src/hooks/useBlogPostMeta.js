import { useMemo } from 'react';
import { blogImageUrl } from '../api/blog';
import { SITE_URL } from '../config/site';
import useArticleShareType from './useArticleShareType';
import useDocumentMeta from './useDocumentMeta';

const absolute = (url) => (url.startsWith('/') ? `${SITE_URL}${url}` : url);

/** The description and share tags (Open Graph, Twitter) of a blog post, for its page and for the preview in the Admin Panel. `thumbnail`: { id, name, width, height, alt }. */
export default function useBlogPostMeta({ title, description, slug, thumbnail, canonical }) {
  const { id, name, width, height, alt } = thumbnail || {};
  const image = useMemo(
    () => (id ? { url: absolute(blogImageUrl(id, name)), type: 'image/webp', width: String(width || ''), height: String(height || ''), alt } : undefined),
    [id, name, width, height, alt],
  );
  useDocumentMeta({ title, description, path: `/blog/${slug}`, image, canonical });
  useArticleShareType();
}
