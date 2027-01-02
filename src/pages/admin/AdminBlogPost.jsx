import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Eye, ImagePlus, Loader2, Newspaper } from 'lucide-react';
import { blogImageUrl, fetchAdminPost, saveAdminPost, uploadBlogImage } from '../../api/blog';
import BlogEditor from '../../components/admin/BlogEditor';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import FaqEditor from '../../components/admin/FaqEditor';
import { ErrorBox, PageHeader, PostStatusBadge, Spinner, cardCls, fmtDateTime } from '../../components/admin/adminUi';
import Button from '../../components/ui/Button';
import { FAQS_TITLE, pictureName, slugify, textOf, toStored } from '../../utils/blogContent';
import { IMAGE_TYPES } from '../../utils/shrinkImage';
import { NEW_POST, backups, fromServer, previews } from './blogDraft';

// About what Google shows of each.
const META_TITLE_GOAL = 60;
const META_DESCRIPTION_GOAL = 160;
const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-ui text-slate-900 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200';

function Panel({ title, note, children }) {
  return (
    <section className={`${cardCls} p-5`}>
      <h2 className="card-title">{title}</h2>
      {note && <p className="mt-1 text-ui text-slate-600">{note}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/** A text field with a hint and a count that turns amber once the text is longer than Google usually shows. */
function MetaField({ id, label, hint, goal, value = '', rows, onChange, ...rest }) {
  const Tag = rows ? 'textarea' : 'input';
  return (
    <div>
      <label htmlFor={id} className="field-label mb-1.5 block">{label}</label>
      <Tag id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-hint`} className={field} {...rest} />
      <p id={`${id}-hint`} className={`mt-1 text-meta ${value.length > goal ? 'text-amber-700' : 'text-slate-500'}`}>
        {value ? `${value.length} characters${value.length > goal ? `, Google usually shows about ${goal}` : ''}` : hint}
      </p>
    </div>
  );
}

export default function AdminBlogPost() {
  const { id } = useParams(); // "new" for a post that has not been saved yet
  const navigate = useNavigate();
  const [post, setPost] = useState(null); // what the server has: { id, status, slug, published_at, updated_at }
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState('');
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [backup, setBackup] = useState(null);
  const [editorKey, setEditorKey] = useState(0);
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(''); // '' | 'draft' | 'published'
  const [message, setMessage] = useState(null); // { ok, text }
  const [unpublishing, setUnpublishing] = useState(false);
  const [editorUploading, setEditorUploading] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const coverRef = useRef(null);
  const loadedId = useRef(null);

  const open = useCallback((next, server) => {
    setPost(server);
    setForm(next);
    setSaved(JSON.stringify(next));
    setSlugTouched(Boolean(next.slug));
    setEditorKey((n) => n + 1);
    setMessage(null);
  }, []);

  useEffect(() => {
    if (loadedId.current === id) return undefined; // just saved for the first time: "new" became the post's own address
    let alive = true;
    const show = (next, server) => {
      loadedId.current = id;
      open(next, server);
      const stored = backups.read(id);
      setBackup(stored && JSON.stringify(stored.form) !== JSON.stringify(next) ? stored : null);
    };
    setLoadError('');
    setForm(null);
    if (id === 'new') show(NEW_POST, null);
    else {
      fetchAdminPost(id)
        .then((p) => { if (alive) show(fromServer(p), p); })
        .catch((e) => { if (alive) setLoadError(e?.message || 'Could not load this post.'); });
    }
    return () => { alive = false; };
  }, [id, attempt, open]);

  const now = JSON.stringify(form);
  const dirty = form !== null && now !== saved;
  useEffect(() => {
    if (!dirty || backup) return undefined; // an offered copy is not replaced before it has been restored or discarded
    const write = () => backups.write(id, JSON.parse(now));
    const t = setTimeout(write, 600);
    window.addEventListener('pagehide', write); // the tab is closed or refreshed before that
    return () => { clearTimeout(t); window.removeEventListener('pagehide', write); };
  }, [dirty, backup, id, now]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMessage(null); };
  const onTitle = (title) => set({ title, ...(slugTouched ? {} : { slug: slugify(title) }) });

  const pickCover = async (file) => {
    setCoverUploading(true);
    setMessage(null);
    try {
      const cover = await uploadBlogImage(file);
      setForm((f) => ({ ...f, cover }));
    } catch (e) {
      setMessage({ text: e?.message || 'The image could not be uploaded. Please try again.' });
    } finally {
      setCoverUploading(false);
    }
  };

  const save = async (status) => {
    if (!form.title.trim()) { setMessage({ text: 'Give the post a title first.' }); return; }
    if (status === 'published' && !textOf(form.content).trim()) { setMessage({ text: 'Write some text before publishing.' }); return; }
    const sent = form;
    setBusy(status);
    setMessage(null);
    try {
      const result = await saveAdminPost(post?.id, {
        title: sent.title, slug: slugTouched ? sent.slug : '', content: sent.content, faqs_title: sent.faqsTitle, faqs: sent.faqs,
        meta_title: sent.metaTitle, meta_description: sent.metaDescription,
        cover_image_id: sent.cover?.id || null, cover_alt: sent.coverAlt, status,
      });
      // Take over what the server filled in, but keep anything typed while it was saving.
      const filled = { title: result.title, slug: result.slug, metaTitle: result.meta_title, metaDescription: result.meta_description, faqsTitle: result.faqs_title };
      setSaved(JSON.stringify({ ...sent, ...filled }));
      setForm((f) => ({ ...f, ...Object.fromEntries(Object.entries(filled).filter(([key]) => f[key] === sent[key])) }));
      setPost(result);
      setSlugTouched(true);
      backups.drop(id);
      previews.drop(id); // a preview tab that is refreshed now shows the saved post
      setBackup(null);
      const text = status === 'draft' ? (post?.status === 'published' ? 'The post is no longer on your site. It is kept as a draft.' : 'Draft saved.') : (post?.status === 'published' ? 'Your changes are live.' : 'Published. The post is now on your blog page.');
      setMessage({ ok: true, text });
      if (id !== result.id) {
        loadedId.current = result.id;
        navigate(`/admin/blog/${result.id}`, { replace: true });
      }
    } catch (e) {
      setMessage({ text: e?.message || 'The post could not be saved. Please try again.' });
      if (status === 'draft' && post?.status === 'published') throw e; // shown in the "Save as Draft" dialog
    } finally {
      setBusy('');
    }
  };

  const openPreview = () => {
    if (previews.write(id, { ...form, names: post?.image_names })) window.open(`/admin/blog/${id}/preview`, '_blank');
    else setMessage({ text: 'The preview could not be opened, because this browser does not let the site store data. Save a draft and try again.' });
  };
  // On a wide screen it is in the Publish card, which stays in view while you scroll. On a narrow one that card is below the post, so there it is at the top.
  const previewButton = (className) => <Button variant="secondary" onClick={openPreview} className={className}><Eye className="h-4 w-4" aria-hidden="true" /> Preview</Button>;
  const published = post?.status === 'published';
  const blocked = Boolean(busy) || editorUploading || coverUploading;

  const back = <Link to="/admin/blog" className="mb-4 inline-flex items-center gap-1.5 rounded text-ui font-medium text-slate-600 hover:text-indigo-700"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All posts</Link>;
  if (loadError) return <>{back}<ErrorBox message={loadError} onRetry={() => setAttempt((n) => n + 1)} /></>;
  if (!form) return <>{back}<Spinner label="Loading post" /></>;

  return (
    <>
      {back}
      <PageHeader icon={Newspaper} tag="Blog" title={id === 'new' ? 'New post' : 'Edit post'}>
        <div className="flex flex-wrap items-center gap-3">
          {published && <a href={`/blog/${post.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-ui font-semibold text-indigo-700 hover:underline">View on site <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}
          {previewButton('xl:hidden')}
        </div>
      </PageHeader>

      {backup && (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-ui text-slate-800">
          <span className="min-w-[200px] flex-1">You have changes from {fmtDateTime(backup.at)} that were never saved.</span>
          <Button size="sm" onClick={() => { setForm(backup.form); setSlugTouched(Boolean(post) || backup.form.slug !== slugify(backup.form.title)); setEditorKey((n) => n + 1); setBackup(null); }}>Restore them</Button>
          <Button size="sm" variant="secondary" onClick={() => { backups.drop(id); setBackup(null); }}>Discard</Button>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <div>
            <label htmlFor="post-title" className="field-label mb-1.5 block">Title</label>
            <input id="post-title" value={form.title} maxLength={200} onChange={(e) => onTitle(e.target.value)} placeholder="For example: 7 ways to screen resumes faster" className={`${field} !py-3 !text-[20px] font-bold tracking-tight`} />
          </div>
          <Panel title="Google and sharing">
            <div>
              <label htmlFor="post-slug" className="field-label mb-1.5 block">URL slug</label>
              <input id="post-slug" value={form.slug} maxLength={100} onChange={(e) => { setSlugTouched(e.target.value !== ''); set({ slug: e.target.value }); }} onBlur={() => { if (slugTouched && form.slug !== slugify(form.slug)) set({ slug: slugify(form.slug) }); }} placeholder="made-from-the-title" className={field} />
              <p className="mt-1 text-meta text-slate-500 [overflow-wrap:anywhere]">hirescop.com/blog/{form.slug || '...'}</p>
              {published && form.slug !== post.slug && <p role="alert" className="mt-1.5 text-meta text-amber-700">Links to the old address, and Google&apos;s result for it, will stop working.</p>}
            </div>
            <MetaField id="post-meta-title" label="Meta title" hint="Left empty, the post title is used." goal={META_TITLE_GOAL} maxLength={200}
              value={form.metaTitle} onChange={(metaTitle) => set({ metaTitle })} placeholder={form.title || 'The headline in Google'} />
            <MetaField id="post-meta-description" label="Meta description" hint="Left empty, the start of the post is used." goal={META_DESCRIPTION_GOAL} maxLength={300} rows={2}
              value={form.metaDescription} onChange={(metaDescription) => set({ metaDescription })} placeholder="Shown in Google, in shared links and on your blog page" />
          </Panel>
          <BlogEditor key={editorKey} content={form.content} onChange={(content) => set({ content: toStored(content) })} onUploading={setEditorUploading} />
          <Panel title="FAQs" note="Shown at the end of the post, and given to Google as FAQ schema.">
            <div>
              <label htmlFor="post-faqs-title" className="field-label mb-1.5 block">FAQs title</label>
              <input id="post-faqs-title" value={form.faqsTitle} maxLength={200} onChange={(e) => set({ faqsTitle: e.target.value })} placeholder={FAQS_TITLE} aria-describedby="post-faqs-title-hint" className={field} />
              <p id="post-faqs-title-hint" className="mt-1 text-meta text-slate-500">The heading above the questions. Left empty, &quot;{FAQS_TITLE}&quot; is used.</p>
            </div>
            <FaqEditor faqs={form.faqs} onChange={(faqs) => set({ faqs })} />
          </Panel>
        </div>

        {/* On a low screen this column has its own scroll bar, so that all of it can be reached from anywhere in a long post. */}
        <div className="space-y-5 xl:sticky xl:top-[68px] xl:-m-2 xl:max-h-[calc(100vh-100px)] xl:overflow-y-auto xl:p-2">
          <Panel title="Publish">
            <div className="flex items-center justify-between gap-3 text-ui">
              <PostStatusBadge status={post?.status || 'draft'} />
              <span className="text-meta text-slate-500">{dirty ? 'Changes not saved yet' : post ? `Saved ${fmtDateTime(post.updated_at)}` : 'Not saved yet'}</span>
            </div>
            {message && <p role={message.ok ? 'status' : 'alert'} className={`rounded-xl border px-3 py-2.5 text-ui ${message.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{message.text}</p>}
            <div className="grid gap-2.5 xl:grid-cols-2">
              <Button className="xl:col-span-2" onClick={() => save('published')} disabled={blocked || (published && !dirty)}>{busy === 'published' ? 'Publishing...' : published ? 'Update live post' : 'Publish'}</Button>
              {published
                ? <Button variant="secondary" onClick={() => setUnpublishing(true)} disabled={blocked}>Save as Draft</Button>
                : <Button variant="secondary" onClick={() => save('draft')} disabled={blocked || (Boolean(post) && !dirty)}>{busy === 'draft' ? 'Saving...' : 'Save as Draft'}</Button>}
              {previewButton('max-xl:hidden')}
            </div>
          </Panel>

          <Panel title="Cover image">
            {form.cover ? (
              <>
                <img src={blogImageUrl(form.cover.id)} alt={form.coverAlt} width={form.cover.width} height={form.cover.height} className="aspect-[16/9] w-full rounded-xl border border-slate-200 object-cover" />
                <div>
                  <label htmlFor="cover-alt" className="field-label mb-1.5 block">ALT tag</label>
                  <input id="cover-alt" value={form.coverAlt} maxLength={300} onChange={(e) => set({ coverAlt: e.target.value })} placeholder="For Google and for people who cannot see it" aria-describedby="cover-alt-hint" className={field} />
                  <p id="cover-alt-hint" className="mt-1 text-meta text-slate-500 [overflow-wrap:anywhere]">Also used on the blog page, and for the picture&apos;s address once published: /images/{pictureName(form.coverAlt, form.title, post?.image_names?.[form.cover.id])}{form.coverAlt ? '' : '. Left empty, the post title is used.'}</p>
                </div>
                <div className="flex gap-4 text-ui font-semibold">
                  <button type="button" onClick={() => coverRef.current.click()} disabled={coverUploading} className="text-indigo-700 hover:underline">{coverUploading ? 'Uploading...' : 'Change'}</button>
                  <button type="button" onClick={() => set({ cover: null, coverAlt: '' })} className="text-red-700 hover:underline">Remove</button>
                </div>
              </>
            ) : (
              <button type="button" onClick={() => coverRef.current.click()} disabled={coverUploading} className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 text-ui font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-700">
                {coverUploading ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-6 w-6" aria-hidden="true" />}
                {coverUploading ? 'Uploading...' : 'Choose an image'}
                <span className="text-meta font-normal text-slate-500">JPG, PNG or WebP, wide pictures fit best</span>
              </button>
            )}
            <input ref={coverRef} type="file" accept={IMAGE_TYPES.join(',')} hidden aria-label="Choose cover image" onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) pickCover(file); }} />
          </Panel>
        </div>
      </div>

      {unpublishing && (
        <ConfirmDialog title="Save this post as a draft?" confirmLabel="Save as Draft" onClose={() => setUnpublishing(false)} onConfirm={() => save('draft')}>
          It will be taken off your site, so visitors can no longer see it. Your changes are saved, and you can publish it again at any time.
        </ConfirmDialog>
      )}
    </>
  );
}
