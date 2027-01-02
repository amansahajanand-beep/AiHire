import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { fetchAdminPost } from '../../api/blog';
import { ErrorBox, Spinner } from '../../components/admin/adminUi';
import BlogArticle from '../../components/blog/BlogArticle';
import BlogSchema from '../../components/blog/BlogSchema';
import { setTitleForPath } from '../../config/routeTitles';
import useBlogPostMeta from '../../hooks/useBlogPostMeta';
import { completeFaqs, readMinutes } from '../../utils/blogContent';
import { postSchemas } from '../blog/blogSchema';
import { fromServer, headOf, previews } from './blogDraft';

/** The post's own title, description, share tags and structured data, as its page will have them. */
function PreviewHead({ form, names }) {
  const { pathname } = useLocation();
  const head = headOf(form, names);
  const [now] = useState(() => new Date());
  useBlogPostMeta({ ...head, canonical: false });
  useEffect(() => setTitleForPath(pathname, head.title), [pathname, head.title]);
  return <BlogSchema schemas={postSchemas(head, completeFaqs(form.faqs), now)} />;
}

/** The tab that the Preview button opens: the post as it was in the editor at that moment, or else as it was last saved. */
export default function AdminBlogPreview() {
  const { id } = useParams();
  const [{ form, names }, setPost] = useState(() => { const copy = previews.read(id)?.form; return { form: copy, names: copy?.names }; });
  const [error, setError] = useState('');

  useEffect(() => {
    if (form) return undefined;
    if (id === 'new') { setError('There is nothing to preview here. Go back to the post and choose Preview again.'); return undefined; }
    let alive = true;
    fetchAdminPost(id)
      .then((post) => { if (alive) setPost({ form: fromServer(post), names: post.image_names }); })
      .catch((e) => { if (alive) setError(e?.message || 'Could not load this post.'); });
    return () => { alive = false; };
  }, [id, form]);

  if (!form) return <div className="mx-auto w-[92%] max-w-[760px] py-24">{error ? <ErrorBox message={error} /> : <Spinner label="Loading preview" />}</div>;
  return (
    <>
      <PreviewHead form={form} names={names} />
      <div className="flex min-h-12 items-center justify-between gap-3 bg-slate-900 px-4 py-2 text-white sm:px-6">
        <p className="text-ui font-medium">Preview: this is how the post will look on your site</p>
        <button type="button" onClick={() => window.close()} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-ui font-semibold hover:bg-white/25"><X className="h-4 w-4" aria-hidden="true" /> Close</button>
      </div>
      <BlogArticle post={{ slug: headOf(form).slug, title: form.title.trim() || 'Untitled post', image_names: names, cover: form.cover && { ...form.cover, alt: form.coverAlt }, content: form.content, faqs: form.faqs, faqs_title: form.faqsTitle, read_minutes: readMinutes(form.content, form.faqs) }} />
    </>
  );
}
