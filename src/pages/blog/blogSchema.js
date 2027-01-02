/* The structured data (JSON-LD) of the blog pages: Organization, WebSite and what the page itself adds. SoftwareApplication, which
   index.html has for the rest of the site, is not on them. Plain data only: scripts/route-heads.mjs reads this file in Node.
   The posts written in the Admin Panel get theirs from the server (backend/app/blog_page.py). */

const SITE = 'https://hirescop.com';

/* The same words as in index.html (blogSchema.test.js checks it). */
export const ABOUT_SITE = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'HireScop',
    url: SITE,
    logo: { '@type': 'ImageObject', url: `${SITE}/assets/logo.webp` },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    url: SITE,
    name: 'HireScop',
    description: 'AI recruitment software and AI hiring platform for AI-powered talent acquisition and AI candidate assessment.',
    inLanguage: 'en',
  },
];

/** The trail Home > Blog > ... `steps`: [name, path] of what follows Home. */
export const breadcrumbs = (...steps) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], ...steps].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })),
});

/** What `schema` in backend/app/blog_page.py makes for a published post, for its preview in the Admin Panel. `faqs`: only complete ones. */
export function postSchemas({ heading, description, slug, thumbnail }, faqs, date) {
  const url = `${SITE}/blog/${slug}`;
  const day = date.toISOString().replace(/\.\d+Z$/, 'Z');
  const parts = [{
    '@type': 'BlogPosting',
    headline: heading,
    description,
    ...(thumbnail ? { image: `${SITE}/images/${thumbnail.name}` } : {}),
    datePublished: day,
    dateModified: day,
    author: { '@type': 'Organization', name: 'HireScop Team', url: SITE },
    publisher: { '@type': 'Organization', name: 'HireScop', logo: { '@type': 'ImageObject', url: `${SITE}/Favicon.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
  }, breadcrumbs(['Blog', '/blog'], [heading, `/blog/${slug}`])];
  if (faqs.length) parts.push({ '@type': 'FAQPage', mainEntity: faqs.map(({ question, answer }) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) });
  return parts.map((part) => ({ '@context': 'https://schema.org', ...part }));
}

export const BLOG_INDEX_SCHEMAS = [breadcrumbs(['Blog', '/blog'])];
