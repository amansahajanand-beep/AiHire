/*
 * Gives every public page its own HTML file at build time, with its own title, description, canonical address and share tags.
 * No browser is needed, so it works on any server and with a plain `vite build`. Without it, a server with no Chrome/Edge
 * sends the home page's tags for every address and Google treats each page as a copy of the home page.
 * scripts/prerender.mjs (when a browser is found) then overwrites these files with the fully rendered pages.
 *
 * Adding a public page, or changing its title or description: update PAGES too. The build warns when a text here no longer
 * matches anything in src/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ABOUT_SITE, BLOG_INDEX_SCHEMAS } from '../src/pages/blog/blogSchema.js';

const SITE = 'https://hirescop.com';

export const PAGES = {
  '/pricing': ['HireScop Pricing: Free, Starter, Growth & Enterprise Plans', 'HireScop pricing for AI resume screening. Start free, no card needed. Save with 6 and 12-month plans. Add Advanced Intelligence when needed.'],
  '/features/ai-resume-screening-software': ['AI Resume Screening Software for Faster Hiring | HireScop', 'AI resume screening software that matches resumes to your job needs, scores every candidate and helps you shortlist faster. Start free with HireScop.'],
  '/solutions/ai-high-volume-hiring-software': ['AI High Volume Hiring Software | HireScop', 'AI high volume hiring software built as a high volume recruitment platform. Screen application piles, score each candidate 0 to 100 and shortlist. Start free.'],
  '/blog': ['AI Recruitment Blog: Hiring Tips & Trends | HireScop', 'Explore the HireScop blog for AI recruitment trends, hiring tips, candidate assessment insights, and practical advice to make your recruitment process easier.'],
  '/about-us': ['About Us | HireScop', 'Meet HireScop, the AI recruitment software that scores and ranks candidates 0 to 100. Learn our mission and how recruiters stay in control of hiring.'],
  '/contact-us': ['Contact Us | HireScop', 'Contact HireScop for questions about AI recruitment software, plans, or a product demo. Send us a message and our team will get back to you soon.'],
  '/privacy-policy': ['Privacy Policy | HireScop', 'How HireScop collects, uses, stores and protects personal data, including resumes and candidate information processed by our AI recruitment software.'],
  '/terms-and-conditions': ['Terms & Conditions | HireScop', 'The terms that apply when you use HireScop, the AI recruitment software for screening resumes, ranking candidates and shortlisting.'],
  '/login': ['Log In to HireScop | AI Recruitment Platform', 'Log in to your HireScop account to screen resumes, review candidate reports and manage your recruitment activities with ease.'],
  '/register': ['Sign Up for HireScop | Create Your Account', 'Create your HireScop account to analyse resumes, evaluate candidates and simplify your recruitment process with AI.'],
  '/forgot-password': ['Forgot Password? Reset Your HireScop Password', 'Forgot your HireScop password? Reset it securely to regain access to your account and continue your recruitment activities.'],
};

/* Pages with their own share picture (/images/<name>.webp, 1600 x 860) and its description. */
const IMAGES = {
  '/features/ai-resume-screening-software': ['ai-resume-screening-software', 'AI Resume Screening Software'],
  '/solutions/ai-high-volume-hiring-software': ['ai-high-volume-hiring-software', 'AI High Volume Hiring Software'],
};

/* The blog page carries its structured data in the HTML itself, also when no browser renders it. */
const SCHEMAS = {
  '/blog': BLOG_INDEX_SCHEMAS,
};
/* As src/components/seo/HeadJsonLd.jsx writes it, so the page replaces this copy instead of adding a second one. */
const ldScript = (schema) => `<!-- Structured data (${schema['@type']}) -->\n<script type="application/ld+json" data-page-ld="${schema['@type']}">${JSON.stringify(schema, null, 2).replace(/</g, '\\u003c')}</script>\n`;

/* Pages whose share title (og:title, twitter:title) differs from the tab title. */
const SHARE_TITLES = { '/solutions/ai-high-volume-hiring-software': 'AI High Volume Hiring Software' };

/* The pages that mark themselves noindex in the app. */
const NOINDEX = ['/login', '/register', '/forgot-password'];

/* The home page's no-JavaScript text, with its own H1, does not belong on another page. */
const withoutHomeNoscript = (html) => html.replace(/<noscript>[\s\S]*?<\/noscript>/g, (block) => (block.includes('<h1') ? '' : block));

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function pageHtml(shell, route) {
  const [title, description] = PAGES[route];
  const [name, alt] = IMAGES[route] || [];
  return withHead(shell, {
    route, title, description, shareTitle: SHARE_TITLES[route], noindex: NOINDEX.includes(route), schemas: SCHEMAS[route],
    image: name && { url: `${SITE}/images/${name}.webp`, width: 1600, height: 860, alt },
  });
}

/** A post written in the Admin Panel, from GET /api/blog/posts/<slug>. Only for the dev server: on the live site backend/app/blog_page.py does this. */
export function postHtml(shell, post) {
  const { thumbnail } = post;
  const image = thumbnail && { ...thumbnail, url: thumbnail.name ? `${SITE}/images/${thumbnail.name}` : `${SITE}/api/blog/images/${thumbnail.id}` };
  return withHead(shell, { route: `/blog/${post.slug}`, title: post.meta_title, description: post.description, article: true, schemas: post.schema, image });
}

function withHead(shell, { route, title, description, shareTitle = title, image, article, noindex, schemas }) {
  const url = `${SITE}${route}`;
  let html = shell.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(title)}</title>`);
  const set = (tag, key, name, attr, value) => {
    const found = new RegExp(`(<${tag}\\s+${key}="${name}"\\s+${attr}=")[^"]*(")`);
    if (!found.test(html)) throw new Error(`[route-heads] <${tag} ${key}="${name}"> is missing from index.html`);
    html = html.replace(found, (_, before, after) => `${before}${escape(value)}${after}`);
  };
  set('link', 'rel', 'canonical', 'href', url);
  set('meta', 'name', 'description', 'content', description);
  set('meta', 'property', 'og:url', 'content', url);
  set('meta', 'property', 'og:title', 'content', shareTitle);
  set('meta', 'property', 'og:description', 'content', description);
  set('meta', 'name', 'twitter:url', 'content', url);
  set('meta', 'name', 'twitter:title', 'content', shareTitle);
  set('meta', 'name', 'twitter:description', 'content', description);
  if (image) {
    set('meta', 'property', 'og:image', 'content', image.url);
    set('meta', 'property', 'og:image:secure_url', 'content', image.url);
    set('meta', 'property', 'og:image:type', 'content', 'image/webp');
    set('meta', 'property', 'og:image:width', 'content', String(image.width || ''));
    set('meta', 'property', 'og:image:height', 'content', String(image.height || ''));
    set('meta', 'property', 'og:image:alt', 'content', image.alt);
    set('meta', 'name', 'twitter:image', 'content', image.url);
    set('meta', 'name', 'twitter:image:alt', 'content', image.alt);
  }
  if (article) set('meta', 'property', 'og:type', 'content', 'article');
  if (noindex) set('meta', 'name', 'robots', 'content', 'noindex');
  // The home page's own extras do not belong on another page: its keywords, structured data and no-JavaScript text.
  return withoutHomeNoscript(html)
    .replace(/[ \t]*<meta\s+name="keywords"[^>]*>\r?\n?/, '')
    .replace(/[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>\r?\n?/g, '')
    .replace('</head>', () => `${schemas ? [...ABOUT_SITE, ...schemas].map(ldScript).join('') : ''}</head>`);
}

/* The local dev server sends index.html for every address, so give the public pages their own tags there too.
   It runs first ('pre'), so vite.config.js can still point the share picture at the local /images/ folder. */
let api;
const routeHeadsDev = {
  name: 'route-heads-dev',
  apply: 'serve',
  configResolved(config) { api = config.server.proxy?.['/api']?.target; },
  transformIndexHtml: {
    order: 'pre',
    async handler(html, ctx) {
      const route = (ctx.originalUrl ?? '').split(/[?#]/)[0].replace(/\/$/, '');
      if (IMAGES[route] || ['/pricing', '/about-us', '/contact-us', '/login', '/blog'].includes(route)) return pageHtml(html, route);
      const [, slug] = /^\/blog\/([a-z0-9-]+)$/.exec(route) || [];
      if (!slug || !api) return html;
      const answer = await fetch(`${api}/api/blog/posts/${slug}`, { signal: AbortSignal.timeout(3000) }).catch(() => null); // the backend may be off
      return answer?.ok ? postHtml(html, await answer.json()) : html;
    },
  },
};

export default function routeHeads() {
  let root;
  let outDir;
  return [routeHeadsDev, {
    name: 'route-heads',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(indexPath)) return; // the build failed before writing the page
      const shell = fs.readFileSync(indexPath, 'utf8');
      const src = path.join(root, 'src');
      const source = fs.readdirSync(src, { recursive: true })
        .filter((f) => /\.(js|jsx)$/.test(f))
        .map((f) => fs.readFileSync(path.join(src, f), 'utf8'))
        .join('\n');
      // Addresses without their own file fall back to this clean shell (see deploy/ and vercel.json): the app pages, and the blog
      // posts written in the Admin Panel. It has no canonical address: the home page's would tell Google that every post is a copy
      // of the home page. Each public page adds its own when it opens (useDocumentMeta).
      fs.writeFileSync(path.join(outDir, 'app-shell.html'), shell.replace(/[ \t]*<link\s+rel="canonical"[^>]*>\r?\n?/, ''));
      for (const [route, texts] of Object.entries(PAGES)) {
        texts.filter((text) => !source.includes(text)).forEach((text) => this.warn(`${route}: "${text}" is not in src/ any more; update scripts/route-heads.mjs`));
        const file = path.join(outDir, route, 'index.html');
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, pageHtml(shell, route));
      }
    },
  }];
}
