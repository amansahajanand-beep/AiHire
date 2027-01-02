import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { fetchBlogPost } from '../../api/blog';
import { NOT_FOUND_TITLE, setTitleForPath } from '../../config/routeTitles';
import useBlogPostMeta from '../../hooks/useBlogPostMeta';
import useNoindex from '../../hooks/useNoindex';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import BlogArticle from '../../components/blog/BlogArticle';
import BlogSchema from '../../components/blog/BlogSchema';
import NotFound from '../NotFound';

function Post({ post }) {
  useBlogPostMeta({ title: post.meta_title, description: post.description, slug: post.slug, thumbnail: post.thumbnail });
  useWithoutHeadTags('meta[name="keywords"]');

  return (
    <>
      <BlogSchema schemas={post.schema} />
      <BlogArticle post={post} />
    </>
  );
}

function LoadError({ onRetry }) {
  useNoindex(); // a moment when the server is down must not be saved by a search engine as the post
  return (
    <div role="alert" className="mx-auto w-[92%] max-w-[760px] py-24 text-center">
      <h1 className="text-[28px] font-extrabold text-slate-950">This post could not be loaded</h1>
      <p className="mt-3 text-[16px] text-slate-700">Please check your connection and try again.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onRetry} className="rounded-xl bg-indigo-700 px-6 py-3 text-[15px] font-bold text-white hover:bg-indigo-800">Try again</button>
        <Link to="/blog" className="rounded-xl border border-indigo-200 px-6 py-3 text-[15px] font-bold text-indigo-700 hover:bg-indigo-50">All posts</Link>
      </div>
    </div>
  );
}

const Loading = () => (
  <div role="status" aria-label="Loading post" className="mx-auto min-h-[80vh] w-[92%] max-w-[1140px] space-y-6 py-12">
    <div className="skeleton h-4 w-40" /><div className="skeleton h-14 w-full max-w-[800px]" /><div className="skeleton h-5 w-72" /><div className="skeleton h-[320px] w-full" />
  </div>
);

export default function BlogPost() {
  const { slug } = useParams();
  const { hash } = useLocation();
  const [result, setResult] = useState({}); // { slug, post } or { slug, error }
  const [attempt, setAttempt] = useState(0);
  const { post, error } = result.slug === slug ? result : {};

  useEffect(() => {
    let alive = true;
    fetchBlogPost(slug)
      .then((data) => {
        if (!alive) return;
        setTitleForPath(`/blog/${slug}`, data.meta_title);
        setResult({ slug, post: data });
      })
      .catch((e) => {
        if (!alive) return;
        if (e?.status === 404) setTitleForPath(`/blog/${slug}`, NOT_FOUND_TITLE);
        setResult({ slug, error: e?.status === 404 ? 'missing' : 'failed' });
      });
    return () => { alive = false; };
  }, [slug, attempt]);

  // A link to a section (/blog/post#section): the section exists only once the post has loaded.
  useEffect(() => {
    if (post && hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [post, hash]);

  if (post) return <Post post={post} />;
  if (error === 'missing') return <NotFound />;
  if (error) return <LoadError onRetry={() => { setResult({}); setAttempt((n) => n + 1); }} />;
  return <Loading />;
}
