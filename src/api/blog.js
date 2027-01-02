import { apiDelete, apiGet, apiPostForm, apiPostJson, apiPutJson } from './client';
import { apiConfig } from './config';
import { shrinkImage } from '../utils/shrinkImage';

/* The blog. Visitors read published posts; the /api/admin/blog addresses answer Super Admins only. */

export const fetchBlogPosts = () => apiGet('/api/blog/posts').then((d) => d.items);
export const fetchBlogPost = (slug) => apiGet(`/api/blog/posts/${encodeURIComponent(slug)}`);
/** A picture in a published post has a name, made from its ALT tag. Any other picture (a draft, one just uploaded) is known by its id. */
export const blogImageUrl = (id, name) => (name ? `/images/${name}` : `${apiConfig.baseUrl}/api/blog/images/${id}`);

export const fetchAdminPosts = () => apiGet('/api/admin/blog/posts').then((d) => d.items);
export const fetchAdminPost = (id) => apiGet(`/api/admin/blog/posts/${encodeURIComponent(id)}`);
export const saveAdminPost = (id, body) => (id ? apiPutJson(`/api/admin/blog/posts/${encodeURIComponent(id)}`, body) : apiPostJson('/api/admin/blog/posts', body));
export const deleteAdminPost = (id) => apiDelete(`/api/admin/blog/posts/${encodeURIComponent(id)}`);

/** Shrinks a picture in the browser, uploads it and returns { id, width, height }. */
export async function uploadBlogImage(file) {
  const { blob, width, height } = await shrinkImage(file);
  const form = new FormData();
  form.append('file', blob, blob.type === 'image/webp' ? 'image.webp' : 'image.jpg');
  form.append('width', String(width));
  form.append('height', String(height));
  return apiPostForm('/api/admin/blog/images', form);
}
