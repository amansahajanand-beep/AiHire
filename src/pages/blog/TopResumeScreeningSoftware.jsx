import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, ChevronDown, Clock, X } from 'lucide-react';

import { SITE_URL } from '../../config/site';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import HeadJsonLd from '../../components/seo/HeadJsonLd';
import {
  PATH, TITLE, HEADING, META_DESCRIPTION, PUBLISHED, BENEFITS, STEPS, COMPARISON, TOOLS, WHY, CHOOSE, FAQS,
} from './resumeScreeningPost';

const URL = `${SITE_URL}${PATH}`;
const IMAGE = `${SITE_URL}/images/ai-resume-screening-software.webp`;
const SHARE_IMAGE = { url: IMAGE, type: 'image/webp', width: '1600', height: '860', alt: 'AI Resume Screening Software' };

const ARTICLE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: HEADING,
  description: META_DESCRIPTION,
  image: IMAGE,
  datePublished: PUBLISHED,
  dateModified: PUBLISHED,
  author: { '@type': 'Organization', name: 'HireScop Team', url: SITE_URL },
  publisher: { '@type': 'Organization', name: 'HireScop', logo: { '@type': 'ImageObject', url: `${SITE_URL}/Favicon.png` } },
  mainEntityOfPage: { '@type': 'WebPage', '@id': URL },
};

// There is no blog index page yet, so the trail goes straight from Home to the article.
const BREADCRUMB_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
    { '@type': 'ListItem', position: 2, name: TITLE, item: URL },
  ],
};

/* Laid out like a technology publication: article header, one reading column and a contents rail beside it. */
const H2 = 'text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-slate-950 sm:text-[32px]';
const H3 = 'text-[22px] font-extrabold leading-snug tracking-[-0.01em] text-slate-950 sm:text-[26px]';
const P = 'mt-4 text-[17px] leading-[1.8] text-slate-700';
const LINK = 'font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-4 hover:decoration-indigo-700';
const SECTION = 'mt-14 scroll-mt-28';

/* Contents: the document's own headings, and the ten tools under their heading. */
const HEADINGS = [
  ['what-is', 'What Is AI Resume Screening Software?'],
  ['why-useful', 'Why AI Resume Screening Software Is Useful'],
  ['how-it-works', 'How AI Resume Screening Works'],
  ['how-we-chose', 'How to Choose the Best AI Resume Screening Software'],
  ['comparison', 'Top 10 Best AI Resume Screening Software Compared'],
  ['software', 'Top 10 Best AI Resume Screening Software'],
  ['how-to-choose', 'How to Choose the Best AI Resume Screening Software'],
  ['conclusion', 'Conclusion'],
  ['faq', 'Frequently Asked Questions'],
];

const Contents = () => (
  <ul className="border-l border-slate-200">
    {HEADINGS.map(([id, label]) => (
      <li key={id}>
        <a href={`#${id}`} className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-[13.5px] leading-snug text-slate-700 hover:border-indigo-600 hover:text-indigo-700">{label}</a>
        {id === 'software' && (
          <ol className="mb-1 grid grid-cols-2 gap-x-2 pl-4">
            {TOOLS.map((tool, i) => (
              <li key={tool.id}><a href={`#${tool.id}`} className="block py-1 text-[12.5px] text-slate-600 hover:text-indigo-700">{i + 1}. {tool.name}</a></li>
            ))}
          </ol>
        )}
      </li>
    ))}
  </ul>
);

const StartFree = ({ className = '' }) => (
  <Link to="/register" className={`inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-center text-[15px] font-bold text-white hover:bg-indigo-800 ${className}`}>
    Start screening free with HireScop <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
  </Link>
);

/* The picture under the byline: the product names on a brand-colour panel, drawn with plain elements. */
const Cover = () => (
  <div role="img" aria-label="AI resume screening software compared" className="mt-9 rounded-[24px] bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-500 p-5 sm:p-10">
    <ul aria-hidden="true" className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
      {TOOLS.map(({ id, name }) => (
        <li key={id} className="flex items-center justify-center rounded-xl bg-white px-3 py-3 text-center text-[14px] font-bold text-indigo-900 shadow-[0_10px_20px_-12px_rgba(15,12,60,0.6)] sm:py-5 sm:text-[16px]">{name}</li>
      ))}
    </ul>
  </div>
);

const Bullets = ({ title, items, good }) => {
  const Icon = good ? Check : X;
  return (
    <div className="mt-6">
      <h4 className="text-[17px] font-bold text-slate-950">{title}</h4>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[15px] leading-relaxed text-slate-700">
            <Icon className={`mt-1 h-4 w-4 shrink-0 ${good ? 'text-emerald-600' : 'text-rose-600'}`} strokeWidth={3} aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
};

/* The phrases the document prints in bold inside its answers. */
const BOLD = /(best AI candidate screening software platforms|best automated resume screening software tools)/;
const withBold = (text) => text.split(BOLD).map((part, i) => (i % 2 ? <strong key={part} className="text-slate-950">{part}</strong> : part));

function Tool({ tool, rank }) {
  const own = tool.id === 'hirescop';
  return (
    <article id={tool.id} className="mt-8 scroll-mt-28 border-t border-slate-200 pt-8">
      <div className="flex items-center gap-4">
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-700 text-[19px] font-extrabold text-white">{rank}</span>
        <h3 className={H3}><span className="sr-only">{rank}. </span>{tool.name}</h3>
      </div>
      <p className={P}>{own && <Link to="/" className={LINK}>HireScop</Link>}{tool.intro}</p>

      {tool.image && (
        <img src={`/images/${tool.image}-768.webp`} srcSet={`/images/${tool.image}-768.webp 768w, /images/${tool.image}.webp ${tool.imageWidth}w`}
          sizes="(min-width: 1024px) 760px, 92vw" width={tool.imageWidth} height={tool.imageHeight} loading="lazy" decoding="async"
          alt={`${tool.name} dashboard`} className="mt-6 h-auto w-full rounded-2xl border border-slate-200" />
      )}

      {own && (
        <img src="/images/meet-hirescop-ai-recruitment-software-768.webp" srcSet="/images/meet-hirescop-ai-recruitment-software-768.webp 768w, /images/meet-hirescop-ai-recruitment-software.webp 1280w, /images/meet-hirescop-ai-recruitment-software-2x.webp 2560w"
          sizes="(min-width: 1024px) 760px, 92vw" width="1280" height="672" loading="lazy" decoding="async"
          alt="HireScop AI recruitment software" className="mt-6 h-auto w-full rounded-2xl border border-slate-200" />
      )}

      <p className="mt-6 rounded-2xl bg-indigo-50 px-5 py-4 text-[16px] leading-[1.75] text-slate-800"><strong className="text-slate-950">Key features:</strong> {tool.features}</p>

      <Bullets title="Pros" items={tool.pros} good />
      <Bullets title="Cons" items={tool.cons} />

      <p className={P}><strong className="text-slate-950">Who can use it:</strong> {tool.who}</p>
      {tool.weak && <p className="mt-3 border-l-4 border-amber-400 bg-amber-50 px-5 py-3 text-[16px] leading-[1.7] text-slate-800"><strong className="text-slate-950">Weak point:</strong> {tool.weak}</p>}

      {own && (
        <>
          <p className={P}>Many platforms on this list place screening inside a large hiring system. That helps big teams, but it can mean more setup and more cost when you only need a better shortlist. HireScop keeps the work simple:</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {WHY.map(([title, text]) => (
              <li key={title} className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-[15px] leading-relaxed text-slate-700"><strong className="text-slate-950">{title}</strong> {text}</li>
            ))}
          </ul>
          <p className={P}>If you need payroll, onboarding or a large candidate database, choose a broader platform. If clear and quick screening is your goal, start with HireScop.</p>
        </>
      )}
    </article>
  );
}

export default function TopResumeScreeningSoftware() {
  useDocumentMeta({ title: TITLE, description: META_DESCRIPTION, path: PATH, image: SHARE_IMAGE });
  useWithoutHeadTags('meta[name="keywords"]');
  // The share type is "website" everywhere else; this page is an article.
  useEffect(() => {
    const tag = document.head.querySelector('meta[property="og:type"]');
    if (!tag) return undefined;
    const before = tag.getAttribute('content');
    tag.setAttribute('content', 'article');
    return () => tag.setAttribute('content', before === 'article' ? 'website' : before);
  }, []);

  return (
    <div className="bg-white">
      <HeadJsonLd schema={ARTICLE_JSON_LD} />
      <HeadJsonLd schema={BREADCRUMB_JSON_LD} />

      <header className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/70 to-white">
        <div className="mx-auto w-[92%] max-w-[1140px] py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="text-[13px] text-slate-600">
            <Link to="/" className="hover:text-indigo-700 hover:underline">Home</Link>
            <span aria-hidden="true" className="mx-2">›</span>
            <span aria-current="page">{TITLE}</span>
          </nav>
          <h1 className="mt-6 max-w-[900px] text-[34px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-950 sm:text-[48px] lg:text-[54px]">{HEADING}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] text-slate-600">
            <span className="flex items-center gap-3 font-semibold text-slate-900">
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-700 text-[13px] font-bold text-white">HS</span>
              By HireScop Team
            </span>
            <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-indigo-700" aria-hidden="true" />Last updated: <time dateTime={PUBLISHED}>Dec 2026</time></span>
            <span className="flex items-center gap-2"><Clock className="h-4 w-4 text-indigo-700" aria-hidden="true" />10 Min Read</span>
          </div>
          <Cover />
        </div>
      </header>

      <div className="mx-auto w-[92%] max-w-[1140px] py-10 sm:py-14 lg:grid lg:grid-cols-[minmax(0,760px)_300px] lg:justify-between lg:gap-14">
        <div className="min-w-0">
          <p className="text-[19px] leading-[1.8] text-slate-800">
            One job post can receive hundreds of resumes. Sometimes reading them all takes days; suitable candidates are missed. There are the best AI resume screening software tools to assist you in effectively reviewing applications. Here we show you how to select optimal AI tools to support your recruitment process – to match both your resources and the number of roles to be filled.
          </p>

          <details className="group mt-7 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-bold text-slate-900">
              On this page <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <nav aria-label="On this page" className="mt-3"><Contents /></nav>
          </details>

          <section id="what-is" className={SECTION}>
            <h2 className={H2}>What Is AI Resume Screening Software?</h2>
            <p className={P}>AI resume screening software analyses a candidate’s resume according to a particular job specification. It provides information to show how suitable each person is, giving a score, a summary and a list of skill gaps.</p>
            <p className={P}>The software does not make the recruitment decisions or replace the recruiter – it creates a list of candidates on which your team makes the hiring decision.</p>
          </section>

          <section id="why-useful" className={SECTION}>
            <h2 className={H2}>Why AI Resume Screening Software Is Useful</h2>
            <ul className="mt-6 space-y-3">
              {BENEFITS.map(([title, text]) => (
                <li key={title} className="flex gap-3 text-[17px] leading-[1.7] text-slate-700">
                  <Check className="mt-1.5 h-5 w-5 shrink-0 text-indigo-700" strokeWidth={3} aria-hidden="true" />
                  <p><strong className="text-slate-950">{title}</strong> {text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section id="how-it-works" className={SECTION}>
            <h2 className={H2}>How AI Resume Screening Works</h2>
            <ol className="mt-6">
              {STEPS.map((step, i) => (
                <li key={step} className="relative flex items-start gap-4 pb-6 last:pb-0">
                  {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[17px] top-9 w-0.5 bg-indigo-100" />}
                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-indigo-700 bg-white text-[14px] font-bold text-indigo-700">{i + 1}</span>
                  <span className="pt-1 text-[17px] leading-relaxed text-slate-700">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section id="how-we-chose" className={SECTION}>
            <h2 className={H2}>How to Choose the Best AI Resume Screening Software</h2>
            <p className={P}>For choosing the best <Link to="/features/ai-resume-screening-software" className={LINK}>AI resume screening software</Link>, you have to analyse tools according to their how clearly the tool explains its results, how well it matches resumes to a job, how easy it is to start, – as well as identifying which teams benefit from each tool. Having a wide range of features did not result in a better ranking.</p>
          </section>

          <section id="comparison" className={SECTION}>
            <h2 className={H2}>Top 10 Best AI Resume Screening Software Compared</h2>
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 shadow-[0_18px_40px_-32px_rgba(30,27,75,0.45)]">
              <table className="w-full border-collapse text-left text-[13px] sm:text-[15px]">
                <thead className="bg-indigo-700 text-white">
                  <tr>{['Tool', 'Best for', 'Pricing approach'].map((h) => <th key={h} scope="col" className="!bg-indigo-700 px-2.5 py-3.5 !text-[13px] !font-bold !text-white sm:px-5">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {COMPARISON.map(([tool, best, price], i) => (
                    <tr key={tool} className={i === 0 ? 'bg-indigo-50' : 'border-t border-slate-100 even:bg-slate-50/70'}>
                      <th scope="row" className="px-2.5 py-3.5 font-bold text-slate-950 sm:px-5"><a href={`#${TOOLS[i].id}`} className="hover:text-indigo-700 hover:underline">{tool}</a></th>
                      <td className="px-2.5 py-3.5 text-slate-700 sm:px-5">{best}</td>
                      <td className="px-2.5 py-3.5 text-slate-700 sm:px-5">{price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="software" className={SECTION}>
            <h2 className={H2}>Top 10 Best AI Resume Screening Software</h2>
            {TOOLS.map((tool, i) => <Tool key={tool.id} tool={tool} rank={i + 1} />)}
          </section>

          <section id="how-to-choose" className={SECTION}>
            <h2 className={H2}>How to Choose the Best AI Resume Screening Software</h2>
            <p className={P}>People search for this in many ways: <strong>best AI resume screening tools</strong>, <strong>best AI CV screening tools</strong> or <strong>best resume screening software tools</strong>. The need is the same. Ask these questions:</p>
            <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200">
              {CHOOSE.map(([question, why]) => (
                <li key={question} className="px-5 py-4 text-[16px] leading-relaxed text-slate-700"><strong className="text-slate-950">{question}</strong> {why}</li>
              ))}
            </ul>
          </section>

          <section id="conclusion" className={SECTION}>
            <h2 className={H2}>Conclusion</h2>
            <p className={P}>The <strong>best AI resume screening software</strong> is the one your team understands, trusts and uses. HireScop suits teams that want clear reports and an easy start. Greenhouse, Workable and Ashby suit broader hiring processes. Eightfold fits enterprises.</p>
            <div className="mt-7 rounded-2xl bg-indigo-50 p-7 text-center"><StartFree /></div>
          </section>

          <section id="faq" className={SECTION}>
            <h2 className={H2}>Frequently Asked Questions</h2>
            <div className="mt-6 space-y-3">
              {FAQS.map(([question, answer]) => (
                <div key={question} className="rounded-2xl border border-slate-200 p-5">
                  <h3 className="text-[17px] font-bold leading-snug text-slate-950">{question}</h3>
                  <p className="mt-2 text-[16px] leading-[1.75] text-slate-700">{withBold(answer)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-2">
            <nav aria-label="On this page">
              <p className="mb-3 text-[12px] font-bold uppercase tracking-[0.16em] text-slate-950">On this page</p>
              <Contents />
            </nav>
            <StartFree className="mt-5 w-full px-3 text-[13.5px]" />
          </div>
        </aside>
      </div>
    </div>
  );
}
