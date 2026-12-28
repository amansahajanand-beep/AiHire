import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Check, ClipboardCheck, Clock, FileText, Flag, 
  Layers, MessageSquare, Scale, Search, Sparkles, Target, UserCheck, UserMinus, 
} from 'lucide-react';

import { SITE_URL } from '../../config/site';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import HeadJsonLd from '../../components/seo/HeadJsonLd';
import { Faq, FinalCta, Reviews } from '../Landing';
import {
  PATH, META_DESCRIPTION, CHALLENGES, STEPS, INSIGHTS, FEATURES, COMPARE, SMARTER, WHY, STRATEGIES, AUDIENCES, TESTIMONIALS, FAQS,
} from './highVolumeContent';

/* The page's look: a light lavender opening, soft lavender bands and large rounded panels, with the same centred headings as the
   comparison table, reviews and FAQ. The layouts themselves are this page's own. */
/* Same width as the site header, so every section lines up with the logo and the Get Started button. */
const WRAP = 'w-[94%] xl:w-[72%] max-w-[1120px] mx-auto';
const PAD = 'py-16 sm:py-20';
const H2 = 'text-balance text-[28px] sm:text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em]';
const H3 = 'text-[18px] font-bold leading-snug tracking-tight';
const BODY = 'text-[16px] leading-[1.7]';
const LAVENDER = 'bg-[linear-gradient(135deg,#F8F7FE_0%,#EEEBFF_100%)]';
const PANEL = 'rounded-3xl border border-indigo-100 bg-white shadow-[0_20px_44px_-30px_rgba(68,45,163,0.45)]';

const Grad = ({ children }) => <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-500 bg-clip-text text-transparent">{children}</span>;

function Head({ children, intro }) {
  return (
    <div className="mx-auto max-w-[760px] text-center">
      <h2 className={`${H2} text-slate-900`}>{children}</h2>
      {intro && <p className={`${BODY} mx-auto mt-4 max-w-[680px] text-slate-700`}>{intro}</p>}
    </div>
  );
}

function Cta({ children = 'Start High Volume Screening' }) {
  return (
    <Link to="/register" className="btn-3d btn-grad-3d inline-flex min-h-12 items-center gap-2 rounded-xl px-6 py-3 text-[14px] font-semibold text-white"
      style={{ background: 'linear-gradient(135deg, #7656EE 0%, #5330D0 100%)', '--btn-rim': '#3A1FA3', '--btn-glow': 'rgba(83, 48, 208, 0.7)' }}>
      {children} <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

const Tile = ({ icon: Icon, className = 'bg-indigo-600 text-white' }) => (
  <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${className}`}><Icon className="h-6 w-6" /></span>
);

/* ---------------------------------------------------------- 1. Hero ---------------------------------------------------------- */

/* The page's own video: the dashboard walkthrough of the feature page's video, with ten jobs and 100 sample resumes. Source: scripts/high-volume-video/.
   It plays muted on a loop; a click or tap pauses or starts it, and visitors who ask for reduced motion start it themselves.
   The first screen shows only a small poster picture; the video file is requested after the page has loaded and the visitor has
   touched, scrolled or moved the mouse (or 8 seconds have passed), so it never slows the first view. */
const VIDEO_LABEL = 'Sample video of HireScop: ten jobs, 100 resumes uploaded, scored from 0 to 100, ranked, and the top candidate shortlisted';

function ScreeningVideo() {
  const ref = useRef(null);
  const [src, setSrc] = useState(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown'];
    let timer;
    const start = () => { stop(); setSrc('/high-volume-hiring.mp4'); };
    const arm = () => {
      EVENTS.forEach((e) => window.addEventListener(e, start, { passive: true }));
      timer = setTimeout(start, 8000);
    };
    function stop() {
      clearTimeout(timer);
      window.removeEventListener('load', arm);
      EVENTS.forEach((e) => window.removeEventListener(e, start));
    }
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load', arm, { once: true });
    return stop;
  }, []);
  useEffect(() => {
    if (src) ref.current?.play().catch(() => {});
  }, [src]);
  const toggle = () => {
    const v = ref.current;
    if (!src) setSrc('/high-volume-hiring.mp4');
    else if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  return (
    <figure className="m-0 min-w-0">
      <div className="relative aspect-video overflow-hidden rounded-3xl bg-white shadow-[0_30px_60px_-30px_rgba(68,45,163,0.45)] ring-8 ring-white/70">
        <img
          src="/high-volume-hiring-poster-960.webp"
          srcSet="/high-volume-hiring-poster-640.webp 640w, /high-volume-hiring-poster-960.webp 960w, /high-volume-hiring-poster-1280.webp 1280w"
          sizes="(min-width: 1024px) 570px, 94vw"
          alt={VIDEO_LABEL}
          width="1280"
          height="720"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <video
          ref={ref}
          className={`absolute inset-0 h-full w-full cursor-pointer object-cover ${playing ? 'opacity-100' : 'opacity-0'}`}
          src={src || undefined}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => setPlaying(true)}
          onClick={toggle}
          aria-label={VIDEO_LABEL}
        />
      </div>
    </figure>
  );
}

function Hero() {
  return (
    <section className="relative overflow-clip bg-[linear-gradient(135deg,#FBFAFF_0%,#EEEBFF_100%)] text-slate-900">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_90%_0%,rgba(167,139,250,0.30),transparent_62%),radial-gradient(ellipse_50%_60%_at_0%_100%,rgba(56,189,248,0.14),transparent_60%)]" />
      <div className={`${WRAP} relative grid grid-cols-[minmax(0,1fr)] items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10`}>
        {/* The white label pill, centred above both columns. */}
        <div className="min-w-0 text-center lg:text-left">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-center text-[12.5px] sm:text-[13px] font-semibold text-indigo-700 shadow-[0_6px_20px_-8px_rgba(68,45,163,0.4)]">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden /> AI High Volume Hiring Software
          </p>
          <h1 className="text-balance text-[30px] sm:text-[49px] lg:text-[clamp(32px,3vw,48px)] font-extrabold leading-[1.08] tracking-[-0.035em]">
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-500 bg-clip-text text-transparent">AI High Volume Hiring Software:</span>{' '}<span className="block whitespace-nowrap">Hire Faster Without</span>{' '}<span className="block whitespace-nowrap">Reading Every Resume</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[560px] text-[16px] leading-[1.7] text-slate-800 lg:mx-0">
            Hiring for many roles at once? Or getting flooded with applicants for a single role? HireScop is AI high volume hiring software, and it checks every application against your job requirements and gives it a score from 0 to 100. So the best-fit people rise to the top of your reading list.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
            <Cta />
          </div>
        </div>
        <ScreeningVideo />
      </div>
    </section>
  );
}

/* ------------------------------------------------- 2. Definition: plain paragraphs under the heading ------------------------------------------------- */

function WhatIs() {
  return (
    <section className={`bg-white ${PAD}`}>
      <div className={WRAP}>
        <h2 className={`${H2} text-center text-slate-900`}>What Is <Grad>High Volume Hiring?</Grad></h2>
        <div className={`${BODY} mx-auto mt-6 max-w-[860px] space-y-5 text-justify text-slate-800`}>
          <p>High volume hiring means recruiting many candidates in a short time or managing a large number of applications for one role. Staffing firms, growing businesses, campus drives and seasonal employers often face this challenge. The real challenge is finding the right candidates quickly and fairly.</p>
          <p>In high-volume recruiting, recruiters handle numerous applications daily, spending time on resumes, spreadsheets, and candidate replies. It can be hard to keep up when applications keep coming.</p>
          <p>Reviewing resumes one by one works for a small number of applicants. But when applications increase, it becomes harder to give each resume the same attention. It also takes more time to compare candidates.</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------- 3. Challenges: heading on the left, one list on the right ------------------------------------------- */

const PROBLEM_LOOK = [
  [Clock, 'bg-amber-100 text-amber-700'],
  [Search, 'bg-rose-100 text-rose-700'],
  [UserMinus, 'bg-sky-100 text-sky-700'],
  [Scale, 'bg-emerald-100 text-emerald-700'],
];

/* On laptops the heading and button stay in view while the four problems scroll past; on phones everything is one column. */
function Challenges() {
  return (
    <section className={`${LAVENDER} ${PAD}`}>
      <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14`}>
        <div className="self-start text-center lg:sticky lg:top-28 lg:text-left">
          <h2 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.035em] text-slate-900 sm:text-[clamp(24px,4.2vw,36px)] lg:text-[clamp(24px,2.3vw,36px)]">
            <span className="block sm:whitespace-nowrap">Why a High Volume of Applications</span>{' '}<span className="block sm:whitespace-nowrap">Overwhelms Recruiting Teams</span>
          </h2>
          <p className={`${BODY} mx-auto mt-4 max-w-[560px] text-slate-700 lg:mx-0`}>Reviewing each high volume application takes time. When hundreds of resumes arrive, recruiters may find it hard to keep up. Some applications may get missed, and the hiring process can take longer.</p>
          <div className="mt-7 hidden lg:block"><Cta>Start Screening Resumes</Cta></div>
        </div>
        <ol className={`${PANEL} divide-y divide-indigo-100 overflow-hidden`}>
          {CHALLENGES.map(([title, body], i) => (
            <li key={title} className="group relative flex gap-4 p-5 transition-colors duration-200 hover:bg-indigo-50/60 sm:gap-5 sm:p-7">
              <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-indigo-600 to-blue-500 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
              <Tile icon={PROBLEM_LOOK[i][0]} className={PROBLEM_LOOK[i][1]} />
              <div className="min-w-0 flex-1">
                <h3 className={`${H3} text-slate-900`}>{title}</h3>
                <p className={`${BODY} mt-2 text-slate-700`}>{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="text-center lg:hidden"><Cta>Start Screening Resumes</Cta></div>
      </div>
    </section>
  );
}

/* ------------------------------------- 4. How it works: the Home page's steps design (scrolling steps, pinned picture) ------------------------------------- */

/* One screenshot of the real dashboard per step, in step order, taken with made-up sample data. */
const STEP_PICTURES = [1, 2, 3, 4].map((n) => `/images/high-volume-step-${n}-zoom.webp`);
const STEP_FRAME = 'relative w-full overflow-hidden rounded-2xl border border-indigo-100/80 bg-[#F5F2FE] shadow-[0_28px_60px_-24px_rgba(31,20,80,0.45)]';
const RATIO = '1600 / 1152';

const STEP_CARD = 'rounded-[28px] border border-slate-200/80 bg-[#F8F9FC]';

/* Page scroll per step: one notch of a mouse wheel, so each scroll shows the next step. */
const STEP_SCROLL = 100;

/* One large card: picture on the left, words on the right, dots at the side. On a laptop the card holds still
   while the page scrolls and moves from step to step; a dot jumps to its step. On phones the four cards are listed. */
function HowItWorks() {
  const [active, setActive] = useState(0);
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  const trackRef = useRef(null);
  const cardRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setWide(mq.matches);
    mq.addEventListener('change', sync);
    sync();
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Where the card sticks, where the track starts and how far the page scrolls while the card is held.
  const measure = () => {
    const track = trackRef.current;
    const card = cardRef.current;
    const top = parseFloat(window.getComputedStyle(card).top) || 0;
    return { top, start: track.getBoundingClientRect().top, range: Math.max(1, track.offsetHeight - card.offsetHeight) };
  };

  useEffect(() => {
    if (!wide) return undefined;
    const onScroll = () => {
      const { top, start, range } = measure();
      setActive(Math.min(STEPS.length - 1, Math.max(0, Math.floor(((top - start) / range) * STEPS.length))));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [wide]);

  const goTo = (i) => {
    const { top, start, range } = measure();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: window.scrollY + start - top + ((i + 0.5) / STEPS.length) * range, behavior: calm ? 'auto' : 'smooth' });
  };

  const picture = (i) => <img src={STEP_PICTURES[i]}
    srcSet={[540, 680, 840].map((w) => `${STEP_PICTURES[i].replace('.webp', `-${w}.webp`)} ${w}w`).concat(`${STEP_PICTURES[i]} 1190w`).join(', ')}
    sizes="(min-width: 1024px) min(620px, calc((100vh - 405px) * 1.389)), 86vw"
    alt={STEPS[i][0]} width="1190" height="857" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />;
  // Hidden steps are only see-through (not `invisible`), so their headings still count as page text.
  const fade = (on) => `[grid-area:1/1] transition-all duration-300 motion-reduce:transition-none ${on ? 'opacity-100' : 'pointer-events-none opacity-0'}`;

  const head = (
    <Head intro={<>You can start using HireScop without any technical knowledge. This <strong>high volume recruiting tool</strong> is simple to use and doesn’t require a complicated setup.</>}>
      <span className="block">How Our <Grad>AI High</Grad></span>{' '}<span className="block"><Grad>Volume Hiring Software</Grad> Works</span>
    </Head>
  );

  return (
    <section id="how-it-works" className="scroll-mt-20 bg-white py-16 sm:py-20 lg:pt-6">
      <div className={WRAP}>

        {wide ? (
          <div ref={trackRef}>
            {/* The heading and the card hold still together, just under the site header. */}
            <div ref={cardRef} className="sticky top-20 flex flex-col gap-4 pt-4">
              {head}
              <div className="flex items-center gap-5">
              <div className={`${STEP_CARD} grid min-w-0 flex-1 grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-center gap-10 p-5 xl:gap-14`}>
                {/* On a short screen the picture shrinks so the heading, card and button all stay in view. */}
                <div className="mx-auto grid w-full" style={{ maxWidth: 'calc((100vh - 405px) * 1.389)' }}>
                  {STEPS.map(([title], i) => (
                    <div key={title} className={`${fade(i === active)} ${STEP_FRAME}`} style={{ aspectRatio: RATIO }}>{picture(i)}</div>
                  ))}
                </div>
                <ol className="grid">
                  {STEPS.map(([title, body], i) => (
                    <li key={title} aria-current={i === active ? 'step' : undefined} className={`${fade(i === active)} ${i === active ? 'translate-y-0' : 'translate-y-4'} self-center`}>
                      <span className="mb-3 block font-mono text-[15px] font-semibold uppercase tracking-[0.18em] text-indigo-500">Step 0{i + 1}</span>
                      <h3 className="text-[30px] font-bold leading-tight tracking-[-0.02em] text-slate-950">{title}</h3>
                      <p className="mt-5 text-[17px] leading-[1.8] text-slate-700">{body}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="flex flex-col">
                {STEPS.map(([title], i) => (
                  <button key={title} type="button" onClick={() => goTo(i)} aria-label={`Step ${i + 1}: ${title}`} aria-current={i === active ? 'step' : undefined} className="group flex h-7 w-6 items-center justify-center">
                    <span className={`h-3 w-3 rounded-full transition-colors ${i === active ? 'bg-indigo-600' : 'bg-slate-300 group-hover:bg-indigo-300'}`} />
                  </button>
                ))}
              </div>
              </div>
              <div className="text-center"><Cta>Try AI Resume Screening</Cta></div>
            </div>
            {/* The scrolling distance during which the card is held. */}
            <div aria-hidden style={{ height: STEPS.length * STEP_SCROLL }} />
          </div>
        ) : (
          <>
          {head}
          <ol className="mt-8 flex flex-col gap-5 text-left">
            {STEPS.map(([title, body], i) => (
              <li key={title} className={`${STEP_CARD} p-4 sm:p-6`}>
                <div className={STEP_FRAME} style={{ aspectRatio: RATIO }}>{picture(i)}</div>
                <span className="mt-5 mb-3 block font-mono text-[15px] font-semibold uppercase tracking-[0.18em] text-indigo-500">Step 0{i + 1}</span>
                <h3 className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-slate-950 sm:text-[24px]">{title}</h3>
                <p className="mt-3 text-[16px] leading-[1.7] text-slate-700">{body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center"><Cta>Try AI Resume Screening</Cta></div>
          </>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------- 5. Applicant insights: picture and a two-column list ------------------------------------------------- */

const INSIGHT_ICONS = [FileText, Target, UserCheck, MessageSquare];

/* The picture, then the five points. */
function Insights() {
  return (
    <section className={`${LAVENDER} ${PAD}`}>
      <div className={WRAP}>
        <Head intro="A score alone does not fully indicate a candidate’s suitability. HireScop clarifies the reasons for each score, making it easier to discuss candidates with hiring managers.">
          What Our <Grad>High Volume Recruiting Software</Grad> Shows About Each Applicant
        </Head>
        <img src="/images/ai-high-volume-hiring-software.webp" alt="AI High Volume Hiring Software" width="1600" height="860" loading="lazy" decoding="async" className="mx-auto mt-11 h-auto w-full max-w-[960px] rounded-[28px] shadow-[0_30px_60px_-34px_rgba(68,45,163,0.55)]" />
        {/* As on the feature page: a plain two-column list under the picture. */}
        <ul className="mx-auto mt-12 grid max-w-[960px] gap-x-12 md:grid-cols-2">
          {INSIGHTS.map(([title, body], n) => {
            const Icon = INSIGHT_ICONS[n];
            return (
              <li key={title} className={`group flex gap-4 py-5`}>
                <Icon aria-hidden strokeWidth={1.8} className="mt-0.5 h-6 w-6 shrink-0 text-indigo-600 transition-transform duration-200 group-hover:scale-125 motion-reduce:transform-none" />
                <div className="min-w-0">
                  <h3 className={`${H3} text-slate-900`}>{title}</h3>
                  <p className={`${BODY} mt-2 text-slate-700`}>{body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* -------------------------------------------- 6. Key features: two columns in the brand colour -------------------------------------------- */

const FEATURE_ICONS = [Target, BarChart3, FileText, Flag, MessageSquare, Layers];

function Features() {
  return (
    <section className={`bg-white ${PAD}`}>
      <div className={WRAP}>
        <Head intro={<>Our high-volume hiring software helps teams to efficiently review a large number of resumes quickly and it is easy to use and doesn’t require a long training process.</>}>
          Key Features of Our <Grad>High Volume Hiring Tool</Grad>
        </Head>
        <ul className="mt-11 grid gap-4 md:grid-cols-2">
          {FEATURES.map(([title, body], i) => {
            const Icon = FEATURE_ICONS[i];
            return (
              <li key={title} className="group relative flex gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 pl-6 shadow-[0_10px_30px_-24px_rgba(21,17,43,0.45)] transition-all duration-300 hover:translate-x-1 hover:shadow-[0_18px_36px_-24px_rgba(68,45,163,0.55)] motion-reduce:transform-none sm:gap-5 sm:p-7 sm:pl-8">
                <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-indigo-500" />
                <Tile icon={Icon} className="bg-indigo-50 text-indigo-700" />
                <div className="min-w-0">
                  <h3 className={`${H3} text-slate-900`}>{title}</h3>
                  <p className={`${BODY} mt-2 text-slate-700`}>{body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ----------------------------------------------------- 7. Manual vs AI table ----------------------------------------------------- */

/* The same table design as the Home page's comparison (class names included), with this page's words. */
const HEADS = ['Hiring Situation', 'Manual High Volume Hiring', 'With HireScop AI-Powered High Volume Hiring'];
const CELL = 'px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 leading-snug break-words';

function Compare() {
  return (
    <section className={`${LAVENDER} ${PAD}`}>
      <div className="w-[92%] xl:w-[72%] max-w-[1120px] mx-auto">
        <h2 className="mx-auto max-w-[760px] text-center text-balance text-[28px] sm:text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em] text-slate-900">
          <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-500 bg-clip-text text-transparent">Manual vs AI-Powered</span>{' '}<span className="block">High Volume Hiring Solutions</span>
        </h2>
        <p className="mx-auto mt-4 max-w-[720px] text-center text-[16px] leading-[1.7] text-slate-700">Recruiters spend a lot of time reading resumes when many people apply for the same job. High volume hiring solutions can reduce the time spent on manual resume checks.</p>
        <div className="mt-11 overflow-x-auto rounded-2xl border border-slate-400 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <table className="lp-table w-full table-fixed text-left text-[12px] max-[359px]:text-[11.5px] sm:text-[14.5px]">
            <caption className="sr-only">Manual vs AI-Powered High Volume Hiring Solutions</caption>
            <colgroup>
              <col className="max-sm:w-[35%] max-[359px]:w-[36%] md:w-[36%] lg:w-[28%]" />
              <col className="max-sm:w-[32.5%] max-[359px]:w-[32%]" />
              <col className="max-sm:w-[32.5%] max-[359px]:w-[32%]" />
            </colgroup>
            <thead>
              <tr className="bg-slate-50 text-slate-900">
                {HEADS.map((h, i) => (
                  <th key={h} scope="col" className={`px-2 max-[359px]:px-1 sm:px-5 py-3.5 sm:py-4 text-center font-extrabold tracking-tight break-words text-[12px] sm:text-[14.5px] ${i === 2 ? 'text-indigo-700 bg-indigo-100/70 border-b-2 border-indigo-500' : 'border-b-2 border-slate-400'} ${i === 0 ? 'border-r border-r-slate-300' : ''}`}>
                    {i === 0 ? (
                      <span className="block bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-center text-[12px] max-sm:normal-case max-sm:tracking-normal sm:text-[13px] font-black uppercase tracking-[0.1em] text-transparent md:whitespace-nowrap">{h}</span>
                    ) : h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {COMPARE.map(([situation, manual, ai]) => (
                <tr key={situation} className="align-top">
                  <th scope="row" className={`${CELL} border-r border-slate-300 text-left font-bold text-slate-900`}>{situation}</th>
                  <td className={`${CELL} text-slate-700`}>{manual}</td>
                  <td className={`${CELL} bg-indigo-50/40 text-slate-800`}>{ai}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------ 8. Smarter platform: purple statement card beside three points ------------------------------------------------ */

/* One small picture per point, each a sketch of the thing the text describes. Sample values only. */
const SMARTER_ART = [
  <div key="score" className="w-full max-w-[340px]">
    <div className="flex items-baseline justify-between"><span className="text-[14px] font-extrabold text-slate-900">Sample match score</span><span className="text-[26px] font-extrabold text-indigo-700">88/100</span></div>
    {[['Skills', '92%'], ['Experience', '84%'], ['Job requirements', '88%']].map(([label, width]) => (
      <div key={label} className="mt-3">
        <span className="text-[12px] font-semibold text-slate-700">{label}</span>
        <span className="mt-1 block h-2 rounded-full bg-white"><span className="block h-2 rounded-full bg-indigo-500" style={{ width }} /></span>
      </div>
    ))}
  </div>,
  <div key="interview" className="w-full max-w-[340px]">
    {['Resume screened', 'Shortlisted', 'Interview questions ready'].map((step, n) => (
      <div key={step} className="relative flex items-center gap-3 pb-4 last:pb-0">
        {n < 2 && <span className="absolute left-[13px] top-7 h-4 w-0.5 bg-indigo-300" />}
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white"><Check className="h-4 w-4" /></span>
        <span className="flex-1 rounded-xl bg-white px-3 py-2 text-[13px] font-semibold text-slate-800">{step}</span>
      </div>
    ))}
  </div>,
  <div key="addon" className="w-full max-w-[340px] rounded-2xl bg-white p-4">
    <div className="flex items-center gap-2 text-[14px] font-bold text-slate-900"><Sparkles className="h-4 w-4 text-indigo-600" />Advanced Intelligence</div>
    <div className="mt-3 flex gap-2">{['Starter', 'Growth'].map((plan) => <span key={plan} className="rounded-full bg-indigo-50 px-3 py-1 text-[12px] font-semibold text-indigo-800">{plan}</span>)}</div>
    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[13px] text-slate-600">
      One month at a time
      <span className="flex h-5 w-9 items-center justify-end rounded-full bg-indigo-600 px-0.5"><span className="h-4 w-4 rounded-full bg-white" /></span>
    </div>
  </div>,
];

/* Centred heading, then one row per point, the picture changing sides from row to row. */
function Smarter() {
  return (
    <section className={`bg-white text-slate-900 ${PAD}`}>
      <div className={WRAP}>
        <Head intro={<>Many high volume recruitment software tools show candidate scores without much explanation. HireScop gives you more details about why each candidate received their score.</>}>
          What Makes HireScop a Smarter <Grad>High Volume Recruitment Platform</Grad>
        </Head>
        <ul className="mx-auto mt-12 flex max-w-[1040px] flex-col gap-12 lg:gap-16">
          {SMARTER.map(([title, body], i) => (
            <li key={title} className="group grid items-center gap-6 md:grid-cols-2 md:gap-14">
              <div aria-hidden className={`flex min-h-[270px] items-center justify-center px-6 py-8 ${LAVENDER} ${i % 2 ? 'rounded-[96px_28px_96px_28px] md:order-2' : 'rounded-[28px_96px_28px_96px]'}`}>
                <div className="w-full max-w-[340px] drop-shadow-[0_18px_28px_rgba(68,45,163,0.18)] transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none">{SMARTER_ART[i]}</div>
              </div>
              <div className="min-w-0 text-center md:text-left">
                <span aria-hidden className="mx-auto block h-1.5 w-14 rounded-full bg-indigo-600 md:mx-0" />
                <h3 className="mt-5 text-balance text-[24px] font-extrabold leading-[1.2] tracking-[-0.025em] sm:text-[28px]">{title}</h3>
                <p className={`${BODY} mt-3 text-slate-700`}>{body}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-12 text-center"><Cta /></div>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 9. Why choose: ticked list in two columns ------------------------------------------------- */

/* One white panel: the heading on a soft left side, the four reasons as a plain two-by-two on the right. */
function Why() {
  return (
    <section className={`${LAVENDER} ${PAD}`}>
      <div className={WRAP}>
        <Head intro="HireScop checks resumes against your job requirements and shows which candidates match the role. You review the results and make the final hiring decisions.">
          <span className="block">Why Choose <Grad>HireScop</Grad> as</span>{' '}<span className="block">Your AI High Volume Hiring Software</span>
        </Head>
        <div className="mx-auto mt-11 max-w-[980px]">
          <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {WHY.map(([title, body]) => (
              <li key={title} className="flex gap-4">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700"><Check className="h-4 w-4" strokeWidth={3} /></span>
                <div className="min-w-0">
                  <h3 className={`${H3} text-slate-900`}>{title}</h3>
                  <p className={`${BODY} mt-1.5 text-slate-700`}>{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------- 10. Strategies: one track ----------------------------------------------------- */

const STRATEGY_ICONS = [ClipboardCheck, Scale, BarChart3, MessageSquare];

/* A soft grey band: an icon in a pale circle, a title and text for each; pointing at one lifts it onto a white card. */
const STRATEGY_TINTS = ['bg-lime-100/70 text-lime-600', 'bg-orange-100/70 text-orange-500', 'bg-violet-100 text-violet-600', 'bg-cyan-100/70 text-cyan-500'];

function Strategies() {
  return (
    <section className={`bg-slate-50 ${PAD}`}>
      <div className={WRAP}>
        <Head intro={<>Getting AI software is one thing. Knowing what you want from a candidate is another. A high volume hiring platform needs clear job requirements to compare applications properly.</>}>
          <span className="block">High Volume Hiring</span>{' '}<span className="block">Strategies That Work Better With AI</span>
        </Head>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STRATEGIES.map(([title, body], i) => {
            const Icon = STRATEGY_ICONS[i];
            return (
              <li key={title} className="group cursor-pointer rounded-2xl border border-transparent px-2 py-8 text-center transition-[background-color,box-shadow,border-color,translate] duration-300 hover:-translate-y-2 hover:border-indigo-200 hover:bg-white hover:shadow-[0_24px_45px_-18px_rgba(68,45,163,0.35)] motion-reduce:hover:translate-y-0">
                <span aria-hidden className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none ${STRATEGY_TINTS[i]}`}><Icon className="h-10 w-10" /></span>
                <h3 className="mx-auto mt-8 max-w-[240px] text-balance text-[18px] font-normal leading-snug tracking-tight text-slate-900">{title}</h3>
                <p className={`${BODY} mx-auto mt-3 max-w-[270px] text-balance text-slate-600`}>{body}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- 11. Who uses it: a ruled row for each team --------------------------------------------------------- */

const AUDIENCE_ROWS = [AUDIENCES.firms, AUDIENCES.hr, AUDIENCES.vacancies, AUDIENCES.campus, AUDIENCES.managers];

function Audiences() {
  return (
    <section className="bg-white pb-16 pt-2 sm:pb-20">
      <div className={WRAP}>
        <Head intro="HireScop is for teams that receive a lot of resumes and don’t have enough time to read every one manually.">
          Who Uses <Grad>HireScop</Grad> for High Volume Hiring
        </Head>
        {/* A numbered list of teams. */}
        <ol className="mx-auto mt-11 max-w-[860px] divide-y divide-indigo-100">
          {AUDIENCE_ROWS.map(([title, body], n) => (
            <li key={title} className="group flex gap-4 py-6 first:pt-0 last:pb-0 sm:gap-8">
              <span aria-hidden className="w-[62px] shrink-0 text-[46px] font-extrabold leading-none tracking-[-0.04em] text-indigo-100 transition-colors duration-200 group-hover:text-indigo-400 sm:w-[76px] sm:text-[58px]">{`0${n + 1}`}</span>
              <div className="min-w-0">
                <h3 className={`${H3} text-slate-900`}>{title}</h3>
                <p className={`${BODY} mt-1.5 text-slate-600`}>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* --------------------------------------------- 12 and 13. Reviews and FAQ: the Home page's design --------------------------------------------- */

/* The same two components the Home page uses (carousel of review cards, accordion with round plus / minus buttons), with this page's words. */
const HOME_FAQS = FAQS.map(([q, a], i) => ({ q: `${i + 1}. ${q}`, a }));

/* Structured data, same approach as the other feature page: breadcrumb and FAQ, built from the list the page shows. */
const PAGE_URL = `${SITE_URL}${PATH}`;
const BREADCRUMB_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
    { '@type': 'ListItem', position: 2, name: 'AI High Volume Hiring Software', item: PAGE_URL },
  ],
};
const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
};

/* The picture shown when this page's link is shared (the same one as on the page). */
const SHARE_IMAGE = { url: 'https://hirescop.com/images/ai-high-volume-hiring-software.webp', type: 'image/webp', width: '1600', height: '860', alt: 'AI High Volume Hiring Software' };

// True only while the page first opens. Meanwhile, sections below the first screen are not laid out or painted
// (faster first view on phones). After that everything is drawn, so tools that read on-screen text see every heading.
function useFirstLoad() {
  const [firstLoad, setFirstLoad] = useState(true);
  useEffect(() => {
    const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown'];
    let timer;
    const done = () => setFirstLoad(false);
    const arm = () => {
      EVENTS.forEach((e) => window.addEventListener(e, done, { once: true, passive: true }));
      timer = setTimeout(done, 8000);
    };
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load', arm, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('load', arm);
      EVENTS.forEach((e) => window.removeEventListener(e, done));
    };
  }, []);
  return firstLoad;
}

export default function AiHighVolumeHiringSoftware() {
  const firstLoad = useFirstLoad();
  useDocumentMeta({ title: SHARE_IMAGE.alt, description: META_DESCRIPTION, path: PATH, image: SHARE_IMAGE });
  useWithoutHeadTags('meta[name="keywords"]');
  return (
    <div className={`min-w-0 max-w-full overflow-x-clip bg-white ${firstLoad ? '[&>section~*]:[contain-intrinsic-size:auto_700px] [&>section~*]:[content-visibility:auto]' : ''}`}>
      <HeadJsonLd schema={BREADCRUMB_JSON_LD} />
      <HeadJsonLd schema={FAQ_JSON_LD} />
      <Hero />
      <WhatIs />
      <Challenges />
      <HowItWorks />
      <Insights />
      <Features />
      <Compare />
      <Smarter />
      <Why />
      <Strategies />
      <Audiences />
      {/* The blocks shared with the Home page, with this page's larger section titles. */}
      <div className="[&_h2]:!font-extrabold sm:[&_h2]:!text-[40px]">
        {/* The Home page's tinted band and soft glow behind its reviews. */}
        <div className="relative overflow-clip border-y border-indigo-100/70 bg-[linear-gradient(135deg,#F8F7FE_0%,#EEEBFF_100%)] py-10 sm:py-[72px] [&>div>section]:!mt-0">
          <span aria-hidden className="pointer-events-none absolute right-[-120px] top-[-80px] h-[320px] w-[320px] rounded-full bg-indigo-300/25 blur-3xl" />
          <div className="relative">
            <Reviews items={TESTIMONIALS} h2="What Hiring Teams Say About HireScop" body="" />
          </div>
        </div>
        <Faq items={HOME_FAQS} heading="FAQs About AI High Volume Hiring Software" />
        <FinalCta />
      </div>
    </div>
  );
}
