import { EMPTY_DOC, firstImage, pictureName, slugify, summary, toStored } from '../../utils/blogContent';

/* A post as the form of the Admin Panel holds it, and the two copies of it that are kept in this browser. */

export const NEW_POST = { title: '', slug: '', metaTitle: '', metaDescription: '', cover: null, coverAlt: '', content: EMPTY_DOC, faqsTitle: '', faqs: [] };

export const fromServer = (p) => ({
  title: p.title, slug: p.slug, metaTitle: p.meta_title, metaDescription: p.meta_description, cover: p.cover && { id: p.cover.id, width: p.cover.width, height: p.cover.height }, coverAlt: p.cover_alt, content: toStored(p.content), faqsTitle: p.faqs_title, faqs: p.faqs,
});

/** What Google and shared links will show of the post once it is published: what is left empty is filled in as on the server (_public in backend/app/routers/blog.py).
    `names`: the names its pictures have now, { id: name }. */
export function headOf(form, names = {}) {
  const title = form.title.trim() || 'Untitled post';
  const first = firstImage(form.content);
  const picture = form.cover ? { ...form.cover, alt: form.coverAlt.trim() } : first && { id: first.imageId, width: first.width, height: first.height, alt: first.alt };
  return {
    heading: title,
    title: form.metaTitle.trim() || title,
    description: form.metaDescription.trim() || summary(form.content),
    slug: slugify(form.slug) || slugify(title),
    thumbnail: picture && { ...picture, alt: picture.alt || title, name: pictureName(picture.alt, title, names[picture.id]) },
  };
}

const copies = (prefix) => ({
  read: (id) => { try { const copy = JSON.parse(localStorage.getItem(prefix + id)); return copy?.form ? { ...copy, form: { ...NEW_POST, ...copy.form } } : null; } catch { return null; } },
  write: (id, form) => { try { localStorage.setItem(prefix + id, JSON.stringify({ at: new Date().toISOString(), form })); return true; } catch { return false; /* storage full or off */ } },
  drop: (id) => { try { localStorage.removeItem(prefix + id); } catch { /* storage off */ } },
});

/* Unsaved writing is copied here while you type, so a closed tab, a wrong click or an expired login does not lose it. It is offered back
   when the post is opened again, and removed once the post is saved. */
export const backups = copies('hirescop.blog-backup.');

/* What the Preview button showed last: the preview is a tab of its own (AdminBlogPreview.jsx) and reads the post from here. */
export const previews = copies('hirescop.blog-preview.');
