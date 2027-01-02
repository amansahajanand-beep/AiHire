import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, Search } from 'lucide-react';
import { blogImageUrl, fetchBlogPosts } from '../../api/blog';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import BlogSchema from '../../components/blog/BlogSchema';
import FinalCta from '../../components/public/FinalCta';
import SocialLinks from '../../components/public/SocialLinks';
import { formatDate } from '../../utils/helpers';
import { BLOG_DESCRIPTION, BLOG_PATH, BLOG_TITLE } from './blogIndexMeta';
import { BLOG_INDEX_SCHEMAS } from './blogSchema';

const PER_PAGE = 12;

/* A post without any picture gets this one, with its title as the ALT tag. */
const toCard = (post) => ({
  ...post, path: `${BLOG_PATH}/${post.slug}`,
  image: post.thumbnail ? { ...post.thumbnail, src: blogImageUrl(post.thumbnail.id, post.thumbnail.name) } : { src: '/images/blog-thumbnail.svg', alt: post.title, width: 1600, height: 900 },
});

/** Whether every word that was typed is in the post's title or description. */
const matches = (post, words) => { const text = `${post.title} ${post.description}`.toLowerCase(); return words.every((word) => text.includes(word)); };

// The build opens this page to save its HTML (scripts/prerender.mjs). The API is not there, so it is saved with empty cards.
const PRERENDERING = /HireScopPrerender/.test(navigator.userAgent);

function Card({ post, eager }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-[0_18px_40px_-32px_rgba(30,27,75,0.45)] transition-shadow hover:shadow-[0_22px_44px_-26px_rgba(30,27,75,0.55)]">
      {/* Above the title's link that covers the card, so that a right click is on the picture itself (its ALT tag, its address). */}
      <Link to={post.path} tabIndex={-1} className="relative z-10 block aspect-[16/9] overflow-hidden bg-indigo-600">
        <img src={post.image.src} alt={post.image.alt} width={post.image.width} height={post.image.height} loading={eager ? undefined : 'lazy'} decoding="async" className="h-full w-full object-cover" />
      </Link>
      <div className="flex flex-1 flex-col p-6">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600">
          <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />{formatDate(post.updated_at || post.published_at)}</span>
          <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />{post.read_minutes} min read</span>
        </p>
        <h2 className="mt-3 text-[20px] font-extrabold leading-snug tracking-[-0.01em] text-slate-950 [overflow-wrap:anywhere]">
          {/* The link covers the whole card. */}
          <Link to={post.path} className="after:absolute after:inset-0 group-hover:text-indigo-700">{post.title}</Link>
        </h2>
        <p className="mt-2.5 line-clamp-3 text-[15px] leading-relaxed text-slate-700 [overflow-wrap:anywhere]">{post.description}</p>
        <span aria-hidden="true" className="mt-auto pt-4 text-[14px] font-bold text-indigo-700">Read more</span>
      </div>
    </article>
  );
}

const Placeholder = () => (
  <div aria-hidden="true" className="overflow-hidden rounded-[22px] border border-slate-200 bg-white">
    <div className="skeleton aspect-[16/9] w-full !rounded-none" />
    <div className="space-y-3 p-6"><div className="skeleton h-4 w-1/2" /><div className="skeleton h-6 w-full" /><div className="skeleton h-16 w-full" /></div>
  </div>
);

/* Words in the brand colours, as in the headings of the other pages. */
const Grad = ({ children }) => <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-500 bg-clip-text text-transparent">{children}</span>;

export default function BlogIndex() {
  useDocumentMeta({ title: BLOG_TITLE, description: BLOG_DESCRIPTION, path: BLOG_PATH });
  useWithoutHeadTags('meta[name="keywords"]');

  const [posts, setPosts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(PER_PAGE);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (PRERENDERING) return undefined;
    let alive = true;
    setFailed(false);
    fetchBlogPosts()
      .then((items) => { if (alive) setPosts(items); })
      .catch(() => { if (alive) { setPosts([]); setFailed(true); } });
    return () => { alive = false; };
  }, [attempt]);

  const cards = useMemo(() => (posts || []).map(toCard), [posts]); // the newest first, as the server sends them
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? cards.filter((post) => matches(post, words)) : cards;

  return (
    <div className="bg-white">
      <BlogSchema schemas={BLOG_INDEX_SCHEMAS} />
      <header className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/70 to-white">
        <div className="mx-auto w-[92%] max-w-[1140px] py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="text-[13px] text-slate-600">
            <Link to="/" className="hover:text-indigo-700 hover:underline">Home</Link>
            <span aria-hidden="true" className="mx-2">›</span>
            <span aria-current="page">Blog</span>
          </nav>
          <h1 className="mt-6 max-w-[900px] text-balance text-[32px] font-extrabold leading-[1.14] tracking-[-0.03em] text-slate-950 sm:text-[44px]">
            Blog: <Grad>Recruitment</Grad> Insights, <Grad>AI Hiring</Grad> Trends &amp; Tips for <Grad>Smarter Hiring</Grad>
          </h1>
          <p className="mt-4 max-w-[760px] text-[17px] leading-[1.7] text-slate-700">Explore the latest recruitment trends, AI hiring updates, and practical tips to help recruiters find, evaluate, and hire the right candidates. Stay informed with insights that make hiring easier and faster.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            <p className="text-[16px] font-bold text-slate-950">Follow us on:</p>
            <SocialLinks labels={['Facebook', 'Twitter', 'LinkedIn', 'Instagram', 'YouTube']} linkClass="h-11 w-11 rounded-xl bg-[#170F3A] text-white transition-colors hover:bg-indigo-700" />
          </div>
        </div>
      </header>

      <section aria-label="Blog posts" aria-busy={posts === null} className="mx-auto w-[92%] max-w-[1140px] py-10 sm:py-14">
        <div role="search" className="relative mb-8">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PER_PAGE); }} placeholder="Search..." aria-label="Search blog posts"
            className="h-14 w-full rounded-2xl border border-slate-300 bg-white pl-13 pr-5 text-[16px] text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
        </div>
        {failed && (
          <p role="alert" className="mb-7 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[15px] text-slate-800">
            Some posts could not be loaded.
            <button type="button" onClick={() => { setPosts(null); setAttempt((n) => n + 1); }} className="font-bold text-indigo-700 underline underline-offset-4">Try again</button>
          </p>
        )}
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {posts === null
            ? [0, 1, 2].map((i) => <Placeholder key={i} />)
            : found.slice(0, shown).map((post, i) => <Card key={post.path} post={post} eager={i < 3} />)}
        </div>
        {posts?.length === 0 && !failed && <p className="py-10 text-center text-[17px] text-slate-700">No posts yet. Please come back soon.</p>}
        {cards.length > 0 && words.length > 0 && (
          <div role="status" className={found.length ? 'sr-only' : 'py-10 text-center text-[17px] text-slate-700'}>
            {found.length ? `${found.length} ${found.length === 1 ? 'post' : 'posts'} found` : (
              <>
                <p className="[overflow-wrap:anywhere]">No posts found for &quot;{query.trim()}&quot;.</p>
                <button type="button" onClick={() => setQuery('')} className="mt-3 font-bold text-indigo-700 underline underline-offset-4">Show all posts</button>
              </>
            )}
          </div>
        )}
        {posts !== null && found.length > shown && (
          <div className="mt-10 text-center">
            <button type="button" onClick={() => setShown((n) => n + PER_PAGE)} className="rounded-xl border border-indigo-200 bg-white px-6 py-3 text-[15px] font-bold text-indigo-700 hover:bg-indigo-50">Show more posts</button>
          </div>
        )}
      </section>

      <FinalCta className="w-[92%] max-w-[1140px] sm:mt-4" />
    </div>
  );
}
