import { SITE_URL } from '../../config/site';

const SHARE = [
  ['Facebook', (url) => `https://www.facebook.com/sharer/sharer.php?u=${url}`],
  ['Twitter', (url, title) => `https://twitter.com/intent/tweet?url=${url}&text=${title}`],
  ['LinkedIn', (url) => `https://www.linkedin.com/sharing/share-offsite/?url=${url}`],
];

/* Facebook opens the address it is given, so that one must have the post. While testing through a public address (a Cloudflare tunnel to
   the dev server) the live site may not have it yet, so there it is the test address (see shareTagsForTests in vite.config.js). */
const site = () => (import.meta.env.DEV && !/^(localhost$|127\.|\[)/.test(window.location.hostname) ? window.location.origin : SITE_URL);

/** The line below a blog post to share it. */
export default function ShareLinks({ path, title }) {
  const url = encodeURIComponent(site() + path);
  return (
    <div role="group" aria-label="Share this post" className="mt-14 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-200 pt-5 text-[16px] text-slate-600">
      <span>Share</span>
      {SHARE.map(([name, address]) => (
        <a key={name} href={address(url, encodeURIComponent(title))} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Share on ${name}`} className="py-1.5 text-slate-900 underline decoration-slate-400 underline-offset-4 hover:text-indigo-700 hover:decoration-indigo-700">{name}</a>
      ))}
    </div>
  );
}
