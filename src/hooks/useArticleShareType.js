import { useEffect } from 'react';

/* The share type (og:type) is "website" everywhere else; blog posts are shared as articles while they are open. */
export default function useArticleShareType() {
  useEffect(() => {
    const tag = document.head.querySelector('meta[property="og:type"]');
    if (!tag) return undefined;
    const before = tag.getAttribute('content');
    tag.setAttribute('content', 'article');
    return () => tag.setAttribute('content', before === 'article' ? 'website' : before);
  }, []);
}
