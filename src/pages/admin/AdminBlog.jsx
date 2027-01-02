import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Newspaper, Pencil, Plus, Trash2 } from 'lucide-react';
import { blogImageUrl, deleteAdminPost, fetchAdminPosts } from '../../api/blog';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { ErrorBox, PageHeader, PostStatusBadge, Spinner, cardCls, fmtDate } from '../../components/admin/adminUi';
import FilterDropdown from '../../components/ui/FilterDropdown';
import SearchInput from '../../components/ui/SearchInput';

const STATUSES = [{ value: 'all', label: 'All posts' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Drafts' }];
const iconBtn = 'inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600';

export default function AdminBlog() {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('all');
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let alive = true;
    setError('');
    fetchAdminPosts()
      .then((items) => { if (alive) setPosts(items); })
      .catch((e) => { if (alive) setError(e?.message || 'Could not load the blog posts.'); });
    return () => { alive = false; };
  }, [attempt]);

  const q = text.trim().toLowerCase();
  const shown = (posts || []).filter((p) => (status === 'all' || p.status === status) && (!q || p.title.toLowerCase().includes(q)));

  return (
    <>
      <PageHeader icon={Newspaper} title="Blog" subtitle="Write, publish and edit the posts on your blog page.">
        <div className="flex flex-wrap gap-3">
          <a href="/blog" target="_blank" rel="noopener" className="btn-3d btn-secondary-3d inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-ui font-medium text-slate-800 hover:bg-slate-50">View blog <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>
          <Link to="/admin/blog/new" className="btn-3d btn-primary-3d inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white hover:bg-indigo-700"><Plus className="h-4 w-4" aria-hidden="true" /> New post</Link>
        </div>
      </PageHeader>

      {error ? <ErrorBox message={error} onRetry={() => setAttempt((n) => n + 1)} /> : posts === null ? <Spinner label="Loading posts" /> : (
        <>
          {posts.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-3">
              <SearchInput role="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by title" className="min-w-[220px] flex-1 sm:max-w-sm" />
              <FilterDropdown aria-label="Status" value={status} onChange={setStatus} options={STATUSES} className="w-[170px]" />
            </div>
          )}
          <div className={`${cardCls} overflow-hidden`}>
            {shown.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-ui">
                  <thead>
                    <tr className="border-b border-slate-200">
                      {['Post', 'Status', 'Published', 'Last changed'].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}
                      <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {p.thumbnail
                              ? <img src={blogImageUrl(p.thumbnail.id)} alt={p.thumbnail.alt} loading="lazy" className="h-11 w-[72px] shrink-0 rounded-lg object-cover" />
                              : <span aria-hidden="true" className="flex h-11 w-[72px] shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-300"><Newspaper className="h-5 w-5" /></span>}
                            <div className="min-w-0 max-w-[420px]">
                              <Link to={`/admin/blog/${p.id}`} className="font-medium text-slate-900 [overflow-wrap:anywhere] hover:text-indigo-700 focus:outline-none focus-visible:underline">{p.title}</Link>
                              <p className="truncate text-meta text-slate-500">/blog/{p.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><PostStatusBadge status={p.status} /></td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">{fmtDate(p.published_at)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">{fmtDate(p.updated_at)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          {p.status === 'published' && <a href={`/blog/${p.slug}`} target="_blank" rel="noopener" title="View" aria-label={`View ${p.title}`} className={iconBtn}><ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}
                          <Link to={`/admin/blog/${p.id}`} title="Edit" aria-label={`Edit ${p.title}`} className={iconBtn}><Pencil className="h-4 w-4" aria-hidden="true" /></Link>
                          <button type="button" onClick={() => setDeleting(p)} title="Delete" aria-label={`Delete ${p.title}`} className={`${iconBtn} hover:!bg-red-50 hover:!text-red-700`}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-4 py-12 text-center text-ui text-slate-600">{posts.length ? 'No posts match your search.' : 'No posts yet. Choose "New post" to write the first one.'}</p>
            )}
          </div>
        </>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this post?" confirmLabel="Delete" danger onClose={() => setDeleting(null)}
          onConfirm={async () => { await deleteAdminPost(deleting.id); setPosts((list) => list.filter((p) => p.id !== deleting.id)); }}
        >
          <strong className="text-slate-900">{deleting.title}</strong> and its images will be removed for good. This cannot be undone.
        </ConfirmDialog>
      )}
    </>
  );
}
