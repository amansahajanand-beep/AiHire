import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronDown, Clock } from 'lucide-react';
import { blogImageUrl } from '../../api/blog';
import { formatDate, parseServerDate } from '../../utils/helpers';
import { dress, outline, withFaqs } from '../../utils/blogContent';
import Author from './Author';
import BlogContent from './BlogContent';
import Contents from './Contents';
import ShareLinks from './ShareLinks';

const StartFree = ({ className = '' }) => (
  <Link to="/register" className={`inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-center text-[15px] font-bold text-white hover:bg-indigo-800 ${className}`}>
    Start screening free with HireScop <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
  </Link>
);

/* A list post ("Top 10 ...") without a cover image: the names it compares on a brand-colour panel. */
const NamesCover = ({ names }) => (
  <div aria-hidden="true" className="mt-9 rounded-[24px] bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-500 p-5 sm:p-10">
    <ul className="flex flex-wrap justify-center gap-2.5 sm:gap-3">
      {names.map((name) => (
        <li key={name} className="flex w-[calc(50%-5px)] items-center justify-center rounded-xl bg-white px-3 py-3 text-center text-[14px] font-bold text-indigo-900 shadow-[0_10px_20px_-12px_rgba(15,12,60,0.6)] sm:w-[calc(20%-10px)] sm:py-5 sm:text-[16px]">{name}</li>
      ))}
    </ul>
  </div>
);
const isNames = (names) => names.length >= 4 && names.length <= 15 && new Set(names).size === names.length && names.every((name) => name.length <= 24);

/** The contents list: every H2, with the H3s below it as its `parts`. */
function contentsOf(doc) {
  const sections = [];
  outline(doc).forEach((h) => {
    if (h.level === 2) sections.push({ ...h, parts: [] });
    else if (h.level === 3) sections.at(-1)?.parts.push(h);
  });
  return sections;
}

/** One post: header, one reading column and a contents rail beside it. Also the Admin Panel's preview. */
export default function BlogArticle({ post }) {
  const { title, cover, image_names: pictures = {} } = post;
  const content = withFaqs(post.content, post.faqs, post.faqs_title);
  const designs = dress(content);
  const sections = contentsOf(content);
  const hasContents = sections.length > 1;
  const names = sections.flatMap((s) => s.parts).filter((h) => designs[h.index].look === 'rank').map((h) => h.text.replace(/^\d+[.)]\s*/, ''));
  // The contents list (on a phone) follows the introduction, and the button comes before closing FAQs.
  const intro = designs.findIndex((d) => d?.look === 'lead') + 1;
  const last = sections.at(-1);
  const faq = last && last.index > intro && designs[last.index].faq ? last.index : undefined;
  const date = parseServerDate(post.updated_at || post.published_at || new Date());

  return (
    <article className="bg-white">
      <header className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/70 to-white">
        <div className="mx-auto w-[92%] max-w-[1140px] py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="text-[13px] text-slate-600">
            <Link to="/" className="hover:text-indigo-700 hover:underline">Home</Link>
            <span aria-hidden="true" className="mx-2">›</span>
            <Link to="/blog" className="hover:text-indigo-700 hover:underline">Blog</Link>
            <span aria-hidden="true" className="mx-2">›</span>
            <span aria-current="page" className="[overflow-wrap:anywhere]">{title}</span>
          </nav>
          <h1 className="mt-6 max-w-[900px] text-[34px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-950 [overflow-wrap:anywhere] sm:text-[48px] lg:text-[54px]">{title}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] text-slate-600">
            <Author />
            <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-indigo-700" aria-hidden="true" />Last updated: <time dateTime={date.toISOString()}>{formatDate(date)}</time></span>
            <span className="flex items-center gap-2"><Clock className="h-4 w-4 text-indigo-700" aria-hidden="true" />{post.read_minutes} Min Read</span>
          </div>
          {cover && (
            <img src={blogImageUrl(cover.id, pictures[cover.id])} alt={cover.alt || title} width={cover.width} height={cover.height} fetchPriority="high"
              className="blog-picture mt-9 h-auto max-h-[680px] w-full rounded-[24px] object-cover" />
          )}
          {!cover && isNames(names) && <NamesCover names={names} />}
        </div>
      </header>

      <div className={`mx-auto w-[92%] py-10 sm:py-14 ${hasContents ? 'max-w-[1140px] lg:grid lg:grid-cols-[minmax(0,760px)_300px] lg:justify-between lg:gap-14' : 'max-w-[760px]'}`}>
        <div className="min-w-0">
          {intro > 0 && <BlogContent doc={content} names={pictures} to={intro} />}
          {hasContents && (
            <details className={`group ${intro ? 'mt-7' : 'mb-7'} rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 lg:hidden`}>
              <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-bold text-slate-900">
                On this page <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <nav aria-label="On this page" className="mt-3"><Contents items={sections} /></nav>
            </details>
          )}
          <BlogContent doc={content} names={pictures} from={intro} to={faq} className={!intro ? '' : content.content[intro]?.type === 'heading' ? 'mt-14' : 'mt-7 lg:mt-4'} />
          <div className="mt-7 rounded-2xl bg-indigo-50 p-7 text-center"><StartFree /></div>
          {faq !== undefined && <BlogContent doc={content} names={pictures} from={faq} className="mt-14" />}
          <ShareLinks path={`/blog/${post.slug}`} title={title} />
        </div>
        {hasContents && (
          <aside className="hidden lg:block">
            <div data-contents-scroll className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-2">
              <nav aria-label="On this page">
                <p className="mb-3 text-[12px] font-bold uppercase tracking-[0.16em] text-slate-950">On this page</p>
                <Contents items={sections} />
              </nav>
              <StartFree className="mt-5 w-full px-3 text-[13.5px]" />
            </div>
          </aside>
        )}
      </div>
    </article>
  );
}
