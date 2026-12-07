import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sparkles, ArrowRight, Timer, LayoutDashboard, Users, Briefcase, FileSearch, Bot, Activity,
  BarChart3, MessageSquare, FileEdit, TrendingUp, UserCheck, Plus, Minus, History, Lock, ClipboardCheck,
  Files, Target, ChevronLeft, ChevronRight, Star, Building2, User, Rocket, Code2, Network,
  Check, ScanSearch, Scale, Zap, Hand, MessagesSquare, Layers,
} from 'lucide-react';
import { REVIEWS_ENABLED, HERO_VIDEO_SRC, HERO_VIDEO_POSTER, HERO_ALT } from '../config/site';
import {
  HERO, STRUGGLING, MEET, STEPS, ACCOUNTABLE, AUDIENCES, FEATURES, WHY, COMPARE, REVIEWS, FAQS, FINAL_CTA,
} from './landing/content';

const WRAP = 'w-[92%] xl:w-[72%] max-w-[1120px] mx-auto';
const H2 = 'text-[28px] sm:text-[34px] font-bold tracking-[-0.03em] leading-[1.1] text-slate-900';
const CARD = 'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)]';
const SECTION = 'mt-14 sm:mt-20 scroll-mt-20';

/* Key words in each heading get a colour gradient (the heading text itself is unchanged for SEO). */
const HIGHLIGHTS = {
  [HERO.h1]: 'AI Recruitment Software',
  [MEET.h2]: 'AI Hiring',
  [STRUGGLING.h2]: 'Right Candidates',
  [STEPS.h2]: 'AI Recruitment',
  [FEATURES.h2]: 'HireScop AI Recruitment',
  [WHY.h2]: 'HireScop',
  [COMPARE.h2]: 'Traditional Recruitment vs AI Recruitment',
  [REVIEWS.h2]: 'Satisfied Recruiters',
  [FINAL_CTA.h2]: 'Smart Hiring',
};

function Colored({ text, dark = false }) {
  const hl = HIGHLIGHTS[text];
  const i = hl ? text.indexOf(hl) : -1;
  if (i < 0) return text;
  const tone = dark ? 'from-violet-500 via-indigo-500 to-blue-500' : 'from-indigo-600 via-violet-600 to-blue-500';
  return (
    <>
      {text.slice(0, i)}
      <span className={`bg-gradient-to-r ${tone} bg-clip-text text-transparent`}>{hl}</span>
      {text.slice(i + hl.length)}
    </>
  );
}

/* One gradient per homepage section, all inside the violet / indigo / blue brand range. */
const BTN_TONES = {
  hero: { background: 'linear-gradient(135deg, #7656EE 0%, #5330D0 100%)', '--btn-rim': '#3A1FA3', '--btn-glow': 'rgba(83, 48, 208, 0.7)' },
  struggling: { background: 'linear-gradient(135deg, #4F46E5 0%, #2563EB 100%)', '--btn-rim': '#1E3FA8', '--btn-glow': 'rgba(37, 99, 235, 0.65)' },
  steps: { background: 'linear-gradient(135deg, #6D28D9 0%, #9333EA 100%)', '--btn-rim': '#4C1D95', '--btn-glow': 'rgba(124, 58, 237, 0.7)' },
};
const BTN_GRAD = 'btn-3d btn-grad-3d inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-white text-[13px] font-semibold';

function StartFreeButton({ className = '', tone = 'hero' }) {
  return (
    <Link to="/register" className={`${BTN_GRAD} ${className}`} style={BTN_TONES[tone]}>
      Start For Free <ArrowRight className="w-3.5 h-3.5" />
    </Link>
  );
}

/* ------------------------------------------------------------------ hero */

const candidates = [
  { rank: '01', initials: 'MK', name: 'Monu Kumar Yadav', score: 78, tone: 'green', rec: 'Recommended' },
  { rank: '02', initials: 'AJ', name: 'Ashish Jaiswal', score: 76, tone: 'green', rec: 'Recommended' },
  { rank: '03', initials: 'SK', name: 'Shreyas K S', score: 75, tone: 'green', rec: 'Recommended' },
  { rank: '04', initials: 'SK', name: 'Sandeep Kumar', score: 70, tone: 'green', rec: 'Consider after Technical Interview' },
  { rank: '05', initials: 'SY', name: 'Sharad Yadav', score: 67, tone: 'amber', rec: 'Consider after Technical Interview' },
  { rank: '06', initials: 'KI', name: 'Kottana Indra Kiran', score: 59, tone: 'red', rec: 'Below 60: Not Recommended' },
];

const TONE = {
  green: { text: 'text-emerald-700', bar: 'bg-emerald-600' },
  amber: { text: 'text-amber-700', bar: 'bg-amber-600' },
  red: { text: 'text-red-600', bar: 'bg-red-500' },
};
const REC_PILL = {
  Recommended: 'bg-emerald-50 text-emerald-700',
  'Consider after Technical Interview': 'bg-blue-50 text-blue-700',
  'Below 60: Not Recommended': 'bg-amber-50 text-amber-700',
};

function ProductMockup() {
  const sideItems = [
    { icon: LayoutDashboard, label: 'Dashboard' },
    { icon: Users, label: 'Candidates', active: true },
    { icon: Briefcase, label: 'Jobs' },
    { icon: FileSearch, label: 'Resume Screening' },
    { icon: Bot, label: 'Automation' },
    { icon: Activity, label: 'Hiring Activity' },
  ];
  const ring = 2 * Math.PI * 22;
  return (
    <div className="relative mt-10 max-w-[1040px] mx-auto">
      <div
        className="absolute inset-x-10 -bottom-6 h-24 rounded-[50%] blur-3xl"
        style={{ background: 'rgba(129,104,238,0.28)' }}
        aria-hidden
      />
      <div className="relative rounded-[22px] border border-slate-200/90 bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(31,20,80,0.35)]">
        <div className="rounded-[17px] border border-slate-200/80 bg-white overflow-hidden">
          {/* window chrome */}
          <div className="relative flex items-center h-9 px-4 border-b border-slate-100 bg-slate-50/60">
            <span className="flex gap-1.5">
              {[0, 1, 2].map((i) => <span key={i} className="w-2 h-2 rounded-full bg-slate-200" />)}
            </span>
            <span className="absolute left-1/2 -translate-x-1/2 font-mono text-[9px] text-slate-700 bg-slate-100 rounded-md px-3 py-0.5">
              app.hirescop.com/candidates
            </span>
          </div>

          <div className="grid md:grid-cols-[150px_minmax(0,1fr)] lg:grid-cols-[150px_minmax(0,1fr)_212px] min-h-[330px] text-left">
            {/* sidebar */}
            <div className="hidden md:block border-r border-slate-100 bg-slate-50/50 p-2.5 space-y-1">
              {sideItems.map(({ icon: Icon, label, active }) => (
                <div
                  key={label}
                  className={`flex items-center gap-2 h-7 px-2 rounded-lg text-[10px] whitespace-nowrap ${
                    active ? 'bg-white border border-slate-200/80 text-slate-900 font-medium shadow-[0_1px_2px_rgba(18,18,28,0.05)]' : 'text-slate-700'
                  }`}
                >
                  <Icon className="w-3 h-3" strokeWidth={1.8} /> {label}
                </div>
              ))}
            </div>

            {/* ranked list */}
            <div className="p-4 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold text-slate-900">Full Stack Developer</p>
                  <p className="font-mono text-[8.5px] text-slate-400 mt-1">JOB-A10486 · 42 candidates ranked</p>
                </div>
                <span className="inline-flex items-center gap-1.5 h-5 px-2 rounded-md bg-emerald-50 text-[9px] font-medium text-emerald-700 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Analysis complete
                </span>
              </div>
              <div className="mt-3.5 rounded-xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                {candidates.map((c) => (
                  <div key={c.rank} className={`flex items-center gap-2.5 px-3 h-[35px] ${c.rank === '01' ? 'bg-slate-50' : ''}`}>
                    <span className="font-mono text-[8px] text-slate-400 w-3">{c.rank}</span>
                    <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 text-[7.5px] font-semibold flex items-center justify-center shrink-0">{c.initials}</span>
                    <span className="flex-1 min-w-0 truncate text-[10px] font-semibold text-slate-900">{c.name}</span>
                    <span className={`w-7 text-[10px] font-semibold tabular-nums ${TONE[c.tone].text}`}>{c.score}%</span>
                    <span className="hidden sm:block w-[62px] h-[3px] rounded-full bg-slate-100 overflow-hidden shrink-0">
                      <span className={`block h-full rounded-full ${TONE[c.tone].bar}`} style={{ width: `${c.score}%` }} />
                    </span>
                    <span className={`hidden sm:block w-[128px] truncate rounded px-1.5 py-0.5 text-[8px] ${REC_PILL[c.rec]}`}>{c.rec}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* detail panel */}
            <div className="hidden lg:flex flex-col border-l border-slate-100 p-3.5 gap-3 min-h-0">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-semibold flex items-center justify-center">MK</span>
                <div className="leading-tight">
                  <p className="text-[10.5px] font-semibold text-slate-900">Monu Kumar Yadav</p>
                  <p className="text-[8.5px] text-slate-700 mt-0.5">Full Stack Developer</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 p-3">
                <span className="relative w-[50px] h-[50px] shrink-0">
                  <svg viewBox="0 0 50 50" className="w-full h-full -rotate-90" aria-hidden>
                    <circle cx="25" cy="25" r="22" fill="none" stroke="#ECE7FF" strokeWidth="4" />
                    <circle cx="25" cy="25" r="22" fill="none" stroke="#6B47E6" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${ring * 0.78} ${ring}`} />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold text-slate-900">78%</span>
                </span>
                <div className="leading-tight">
                  <p className="text-[8.5px] text-slate-700">Match Score</p>
                  <p className="text-[10.5px] font-semibold text-emerald-700 mt-1">Recommended</p>
                </div>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
                <p className="flex items-center gap-1.5 text-[9px] font-medium text-indigo-700">
                  <Sparkles className="w-2.5 h-2.5" /> AI Candidate Summary
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {['100%', '82%', '64%'].map((w) => <span key={w} className="block h-1 rounded-full bg-indigo-200/70" style={{ width: w }} />)}
                </div>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-1.5">
                <span className="h-7 rounded-lg bg-[#12121C] text-white text-[9.5px] font-medium flex items-center justify-center">Shortlist</span>
                <span className="h-7 rounded-lg border border-slate-200 text-slate-800 text-[9.5px] font-medium flex items-center justify-center">Review</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* floating cards */}
      <div className="hidden md:flex absolute -left-7 top-[104px] items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-[0_14px_30px_-12px_rgba(18,18,28,0.25)]">
        <span className="w-8 h-8 rounded-lg bg-[#12121C] flex items-center justify-center">
          <Timer className="w-4 h-4 text-white" strokeWidth={1.8} />
        </span>
        <span className="leading-tight text-left">
          <span className="block text-[14px] font-semibold text-slate-900">14.7h</span>
          <span className="block text-[9.5px] text-slate-700">saved this month</span>
        </span>
      </div>
      <div className="hidden md:flex absolute -right-5 bottom-[76px] items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-[0_14px_30px_-12px_rgba(18,18,28,0.25)]">
        <span className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
          <UserCheck className="w-4 h-4 text-emerald-600" strokeWidth={1.8} />
        </span>
        <span className="leading-tight text-left">
          <span className="block text-[11px] font-semibold text-slate-900">Candidate shortlisted</span>
          <span className="block text-[9.5px] text-slate-700">by Career · just now</span>
        </span>
      </div>
    </div>
  );
}

/* The hero video (1.6 MB) is only requested once the page has finished loading and the browser is idle, and not on
   data-saver or very slow connections. Until then the poster image (the real LCP element) has the connection to itself. */
function useHeroVideoReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const conn = navigator.connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || '')) return undefined;
    let idle;
    let timer;
    const start = () => {
      if ('requestIdleCallback' in window) idle = requestIdleCallback(() => setReady(true), { timeout: 2500 });
      else timer = setTimeout(() => setReady(true), 1500);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      if (idle) cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, []);
  return ready;
}

function Hero() {
  const [playing, setPlaying] = useState(false);
  const videoReady = useHeroVideoReady();
  return (
    <section id="top" className="relative">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[640px]"
        aria-hidden
        style={{
          background:
            'radial-gradient(ellipse 520px 260px at 50% 150px, rgba(129,104,238,0.2), transparent 70%), linear-gradient(rgba(18,18,28,0.035) 1px, transparent 1px) 0 0 / 44px 44px, linear-gradient(90deg, rgba(18,18,28,0.035) 1px, transparent 1px) 0 0 / 44px 44px',
          WebkitMaskImage: 'linear-gradient(180deg, #000 55%, transparent)',
          maskImage: 'linear-gradient(180deg, #000 55%, transparent)',
        }}
      />
      <div className={`${WRAP} relative pt-10 sm:pt-14 text-center`}>
        <span className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-white border border-indigo-100 text-[11px] font-medium text-indigo-700 shadow-sm">
          <Sparkles className="w-3 h-3" /> {HERO.tag}
        </span>

        <h1 className="mx-auto mt-7 max-w-[820px] text-[32px] sm:text-[46px] leading-[1.05] font-bold tracking-[-0.035em] text-slate-900">
          <Colored text={HERO.h1} />
        </h1>
        <p className="mx-auto mt-6 max-w-[640px] text-[13.5px] sm:text-[14.5px] leading-relaxed text-slate-800">{HERO.body}</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <StartFreeButton />
        </div>

        {HERO_VIDEO_SRC ? (
          <div className="relative mt-10 max-w-[1000px] mx-auto rounded-[22px] border border-slate-200/90 bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(31,20,80,0.35)]">
            {/* Landscape 16:9. The poster is a real <img> (with alt text) so it is indexable; the video plays over it. */}
            <div className="relative aspect-video overflow-hidden rounded-[17px] bg-slate-900">
              {/* LCP element: in the HTML from the start, high fetch priority, never lazy. Smaller WebP sizes for small screens. */}
              <img
                src={HERO_VIDEO_POSTER}
                srcSet="/hero-poster-640.webp 640w, /hero-poster-960.webp 960w, /hero-poster-1280.webp 1280w, /hero-poster-1920.webp 1920w"
                sizes="(min-width: 1024px) 1100px, 94vw"
                alt={HERO_ALT}
                width="1280"
                height="720"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
              {videoReady && (
                <video
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${playing ? 'opacity-100' : 'opacity-0'}`}
                  onPlaying={() => setPlaying(true)}
                  src={HERO_VIDEO_SRC}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  aria-hidden="true"
                  tabIndex={-1}
                />
              )}
            </div>
          </div>
        ) : (
          <ProductMockup />
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------- zig-zag visuals */

/* A landscape (8:5) picture with alt text. The files live in public/images and are generated by
   scripts/section-images (edit scenes.html, run render.py). */
/* Each picture has a 1x file and a "-2x" file (2x the pixels); the browser picks by screen size and density. */
const hiRes = (src) => src.replace(/\.webp$/, '-2x.webp');
// 768w: phones (about 380 css px wide at 2x) get a file sized for them instead of the 1152/1280px one.
const midRes = (src) => src.replace(/\.webp$/, '-768.webp');
const imageSrcSet = (src, w) => `${midRes(src)} 768w, ${src} ${w}w, ${hiRes(src)} ${w * 2}w`;

function SectionImage({ src, alt, priority = false, wide = false }) {
  const w = wide ? 1280 : 1152;
  return (
    <div className={`relative ${wide ? 'aspect-video' : 'aspect-[8/5]'} w-full overflow-hidden rounded-3xl border border-indigo-100/80 bg-[#F5F2FE] shadow-[0_24px_60px_-28px_rgba(31,20,80,0.4)]`}>
      <img
        src={src}
        srcSet={imageSrcSet(src, w)}
        sizes="(min-width: 768px) 50vw, 100vw"
        alt={alt}
        width={w}
        height="720"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
}

/* ------------------------------------------------------- zig-zag sections */

function ZigZagRow({ id, h2, body, cta, visualCta, visual, reverse, first, children }) {
  return (
    <div id={id} className={`grid md:grid-cols-2 gap-8 md:gap-14 items-center scroll-mt-20 ${first ? '' : 'mt-12 sm:mt-16'}`}>
      <div className={reverse ? 'md:order-2' : ''}>
        <h2 className={H2}><Colored text={h2} /></h2>
        {body && (
          <div className="mt-5 space-y-4 text-[14.5px] leading-[1.7] text-slate-800">
            {body.split('\n').map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {children}
        {cta && <div className="mt-7"><StartFreeButton /></div>}
      </div>
      <div className={reverse ? 'md:order-1' : ''}>
        {visual}
      </div>
      {visualCta && <div className="flex justify-center md:col-span-2"><StartFreeButton tone="struggling" /></div>}
    </div>
  );
}

function StrugglingSection() {
  return (
    <section className={`${WRAP} ${SECTION}`}>
      <ZigZagRow id="struggling" first visualCta h2={STRUGGLING.h2} body={STRUGGLING.body} visual={<SectionImage src="/images/struggling-candidates.webp" alt="HireScop turns 248 unreviewed applications into a ranked shortlist of top candidates" />} />
    </section>
  );
}

function MeetSection() {
  return (
    <section className={`${WRAP} ${SECTION}`}>
      <ZigZagRow id="meet" first h2={MEET.h2} body={MEET.body} reverse visual={<SectionImage src="/images/meet-hirescop-ai-recruitment-software.webp" alt={HERO_ALT} wide />} />
    </section>
  );
}

const STEP_ICONS = [Files, FileSearch, Target, BarChart3, UserCheck];

const delay = (ms) => ({ animationDelay: `${ms}ms` });

/* One landscape image per step; the one for the active step is shown (all stay in the page for indexing). */
const STEP_IMAGE_SRCS = [
  '/images/step-1-add-job-and-resumes.webp',
  '/images/step-2-ai-analyses-resumes.webp',
  '/images/step-3-candidate-match-score.webp',
  '/images/step-4-ranked-candidate-list.webp',
  '/images/step-5-you-decide.webp',
];
// Each image's alt text is its step title, e.g. "Add Your Job Description and Candidate Profiles".
const STEP_IMAGES = STEP_IMAGE_SRCS.map((src, i) => [src, STEPS.items[i].title.replace(/^\d+\.\s*/, '')]);
const STEP_SIZES = '(min-width: 1024px) 60vw, 100vw';

function StepImage({ active }) {
  // Warm the cache so switching steps doesn't wait on the network.
  useEffect(() => {
    // Warm the other step pictures only after the page has loaded and the browser is idle (not during the first paint).
    const warm = () => STEP_IMAGES.forEach(([src]) => { const img = new Image(); img.sizes = STEP_SIZES; img.srcset = imageSrcSet(src, 1152); img.src = src; });
    let idle;
    let timer;
    const start = () => {
      if ('requestIdleCallback' in window) idle = requestIdleCallback(warm, { timeout: 5000 });
      else timer = setTimeout(warm, 3000);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      if (idle) cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, []);
  // Full width of the stage, capped by the viewport height so the whole step (text + image) fits on screen.
  return (
    <div
      className="relative mx-auto aspect-[8/5] overflow-hidden rounded-2xl border border-indigo-100/80 bg-[#F5F2FE] shadow-[0_28px_60px_-24px_rgba(31,20,80,0.45)]"
      style={{ width: 'min(100%, calc(((100vh - 500px) * 1.6) / var(--hz, 1)))', minWidth: 'min(100%, 300px)' }}
    >
      {/* Only the active step's image is in the page, so its alt text is that step's title. */}
      <img
        key={active}
        src={STEP_IMAGES[active][0]}
        srcSet={imageSrcSet(STEP_IMAGES[active][0], 1152)}
        sizes={STEP_SIZES}
        alt={STEP_IMAGES[active][1]}
        width="1152"
        height="720"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
        style={{ animation: 'hs-up 450ms ease-out both' }}
      />
    </div>
  );
}

const STEP_VH = 25; // scroll distance per step, in viewport heights: one short swipe moves to the next step
const STAGE_TOP = 80; // sticky offset (header is 64px)

function Steps() {
  const [active, setActive] = useState(0);
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const count = STEPS.items.length;

  // Scrolling through the tall track moves the active step; the stage stays pinned, so only one step is ever shown.
  useEffect(() => {
    const pick = () => {
      const track = trackRef.current;
      const stage = stageRef.current;
      if (!track || !stage) return;
      // offsetHeight is in the page's own (zoomed) units, the scroll position in screen pixels: bring them to the same scale
      const zoom = track.offsetHeight ? track.getBoundingClientRect().height / track.offsetHeight : 1;
      const range = (track.offsetHeight - stage.offsetHeight) * zoom;
      if (range <= 0) return;
      const scrolled = STAGE_TOP - track.getBoundingClientRect().top;
      const idx = Math.floor((scrolled / range) * count);
      setActive(Math.min(count - 1, Math.max(0, idx)));
    };
    window.addEventListener('scroll', pick, { passive: true });
    window.addEventListener('resize', pick);
    pick();
    return () => {
      window.removeEventListener('scroll', pick);
      window.removeEventListener('resize', pick);
    };
  }, [count]);

  const step = STEPS.items[active];
  return (
    <section id="how-it-works" className={`${WRAP} ${SECTION}`}>
      <div
        className="rounded-[32px] border border-indigo-100/80 px-3 pt-8 pb-4 sm:px-10 sm:pt-14 sm:pb-8"
        style={{
          background:
            'radial-gradient(rgba(107,71,230,0.13) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(180deg, #F4F1FF 0%, #F8F7FE 100%)',
        }}
      >
        {/* All steps stay in the page for search engines and screen readers, but only the active one is drawn. */}
        <ol className="sr-only">
          {STEPS.items.map((st) => (
            <li key={st.title}><strong>{st.title}</strong> {st.body}</li>
          ))}
        </ol>

        <div ref={trackRef} className="relative mt-8" style={{ height: `calc((${count * STEP_VH}vh + 100dvh) / var(--hz, 1))` }}>
          <div ref={stageRef} className="sticky flex flex-col items-center" style={{ top: `calc(${STAGE_TOP}px / var(--hz, 1))`, minHeight: `calc((100dvh - ${STAGE_TOP + 16}px) / var(--hz, 1))` }}>
            <div className="text-center">
              <p className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white border border-indigo-100 font-mono text-[10px] tracking-[0.14em] uppercase text-indigo-600 shadow-sm">
                <span className="relative flex w-1.5 h-1.5">
                  <span className="absolute inset-0 rounded-full bg-indigo-400 animate-ping" />
                  <span className="relative w-1.5 h-1.5 rounded-full bg-indigo-500" />
                </span>
                How it works
              </p>
              <h2 className={`${H2} mt-3`}><Colored text={STEPS.h2} /></h2>
            </div>
            {/* Step + image sit in the middle of the pinned screen; the button stays at the bottom. */}
            <div className="my-auto flex w-full flex-col items-center py-4">
            <div
              key={active}
              className="w-full max-w-[680px] rounded-2xl border border-indigo-300 bg-white p-4 text-left shadow-[0_0_0_4px_rgba(107,71,230,0.08),0_18px_40px_-18px_rgba(107,71,230,0.45)] sm:p-5"
              style={{ animation: 'hs-up 500ms ease-out both' }}
            >
              <div className="flex flex-col gap-1">
                <p className="shrink-0 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.14em] text-indigo-600">Step 0{active + 1}</p>
                <h3 className="min-w-0 text-[17px] font-semibold tracking-tight text-slate-900">{step.title.replace(/^\d+\.\s*/, '')}</h3>
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-800">{step.body}</p>
              <span className="mt-4 block h-0.5 w-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-400" aria-hidden />
            </div>

            <div className="-mx-1 mt-5 w-[calc(100%+0.5rem)] sm:mx-0 sm:w-full"><StepImage active={active} /></div>
            </div>
            <div className="flex justify-center"><StartFreeButton tone="steps" /></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Accountable() {
  const icons = [ClipboardCheck, History, Lock];
  return (
    <section className={`${WRAP} ${SECTION}`}>
      <ZigZagRow id="accountable" first h2={ACCOUNTABLE.h2} body={ACCOUNTABLE.body} reverse visual={<SectionImage src="/images/accountable-recruitment-process.webp" alt="Clean and accountable Recruitment Process" />}>
        <ul className="mt-6 space-y-4">
          {ACCOUNTABLE.items.map((item, i) => {
            const Icon = icons[i];
            return (
              <li key={item.title} className="flex items-start gap-3.5">
                <span className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
                  <Icon className="w-3.5 h-3.5 text-indigo-600" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-[14.5px] leading-relaxed text-slate-700">{item.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </ZigZagRow>
    </section>
  );
}

/* ------------------------------------------------------------ card grids */

const TONES = ['bg-blue-50 text-blue-600', 'bg-amber-50 text-amber-600', 'bg-purple-50 text-purple-600', 'bg-emerald-50 text-emerald-600', 'bg-indigo-50 text-indigo-600', 'bg-rose-50 text-rose-600'];

function CardGrid({ id, h2, items, icons }) {
  return (
    <section id={id} className={`${WRAP} ${SECTION}`}>
      <h2 className={`${H2} text-center mx-auto max-w-[680px]`}><Colored text={h2} /></h2>
      <div className="mt-11 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {items.map((item, i) => {
          const Icon = icons[i % icons.length];
          return (
            <div key={item.title} className={`${CARD} lp-card p-5`}>
              <span className={`lp-icon w-9 h-9 rounded-xl flex items-center justify-center ${TONES[i % TONES.length]}`}>
                <Icon className="w-4 h-4" strokeWidth={1.8} />
              </span>
              <h3 className="mt-5 text-[14.5px] font-semibold tracking-tight text-slate-900">{item.title}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-slate-700">{item.body}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- compare */

function Compare() {
  return (
    <section id="compare" className={`${WRAP} ${SECTION}`}>
      <h2 className={`${H2} text-center mx-auto max-w-[760px]`}><Colored text={COMPARE.h2} /></h2>
      <div className={`${CARD} mt-11 overflow-x-auto`}>
        <table className="lp-table w-full table-fixed text-left text-[11.5px] sm:text-[12.5px]">
          <caption className="sr-only">{COMPARE.h2}</caption>
          <thead>
            <tr className="bg-slate-50 text-slate-900">
              {COMPARE.head.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`px-2.5 sm:px-5 py-3.5 sm:py-4 text-center font-extrabold tracking-tight text-[12px] sm:text-[14.5px] ${
                    i === 2 ? 'text-indigo-700 bg-indigo-100/70 border-b-2 border-indigo-500' : 'border-b-2 border-slate-300'
                  }`}
                >
                  {i === 0 ? (
                    <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-[10.5px] sm:text-[12px] font-bold uppercase tracking-[0.12em] text-transparent">{h}</span>
                  ) : h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {COMPARE.rows.map(([a, b, c]) => (
              <tr key={a} className="align-top">
                <th scope="row" className="px-2.5 sm:px-5 py-3 sm:py-3.5 text-left font-medium text-slate-900 w-[24%] sm:w-[22%] break-words">{a}</th>
                <td className="px-2.5 sm:px-5 py-3 sm:py-3.5 text-slate-700 w-[38%] sm:w-[39%] break-words">{b}</td>
                <td className="px-2.5 sm:px-5 py-3 sm:py-3.5 text-slate-800 bg-indigo-50/40 w-[38%] sm:w-[39%] break-words">{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- reviews */

const REVIEW_MS = 650; // slide duration
const REVIEW_EVERY = 3600; // time between automatic slides

/* Continuously moving review showcase: an endless track (three copies of the list, re-centred invisibly after each slide)
   with the active card centred, enlarged and highlighted. One timer drives the auto-advance; manual actions restart it. */
export function Reviews() {
  const section = useRef(null);
  const view = useRef(null);
  const items = REVIEWS.items;
  const count = items.length;
  const slides = [...items, ...items, ...items];

  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [nudge, setNudge] = useState(0); // bumped on manual actions so auto-advance waits a full interval
  const [width, setWidth] = useState(0);
  const [pos, setPos] = useState(count); // index into `slides`; the middle copy is [count, 2 * count)
  const [animate, setAnimate] = useState(true);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const posRef = useRef(count);
  const busy = useRef(false);
  const busyTimer = useRef(null);
  const press = useRef(null);
  const moved = useRef(false);

  const perView = width >= 860 ? 3 : width >= 560 ? 2 : 1;
  const slot = width ? (perView === 1 ? width * 0.84 : width / perView) : 0;
  const active = pos % count;
  const offset = width / 2 - slot / 2 - pos * slot + drag;

  const setPosition = (v) => { posRef.current = v; setPos(v); };

  // after a slide, silently jump back to the equivalent card in the middle copy (identical look, so no visible jump)
  const settle = () => {
    busy.current = false;
    const p = posRef.current;
    if (p >= count && p < 2 * count) return;
    setAnimate(false);
    setPosition((p % count + count) % count + count);
    requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
  };
  const move = (delta) => {
    if (busy.current || !delta) return;
    busy.current = true;
    setPosition(posRef.current + delta);
    clearTimeout(busyTimer.current);
    busyTimer.current = setTimeout(settle, reduced ? 30 : REVIEW_MS + 60);
  };
  const manual = (delta) => { setNudge((n) => n + 1); move(delta); };
  const goTo = (i) => {
    let d = i - (posRef.current % count);
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
    manual(d);
  };

  // measure the viewport (before paint, so the first frame is already laid out)
  useLayoutEffect(() => {
    const el = view.current;
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // reveal when the section scrolls into view
  useEffect(() => {
    const el = section.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => () => clearTimeout(busyTimer.current), []);

  // the only auto-advance timer: paused on hover / focus / drag, off for reduced motion
  useEffect(() => {
    if (!seen || paused || dragging || reduced) return undefined;
    const id = setInterval(() => move(1), REVIEW_EVERY);
    return () => clearInterval(id);
  }, [seen, paused, dragging, reduced, nudge]); // eslint-disable-line react-hooks/exhaustive-deps

  // the homepage is slightly zoomed: pointer movement (screen px) is converted to the carousel's own units
  const pageZoom = () => {
    const el = view.current;
    return el && el.clientWidth ? el.getBoundingClientRect().width / el.clientWidth : 1;
  };
  // drag / swipe (mouse and touch); vertical page scrolling stays native through touch-action: pan-y
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (busy.current) return;
    press.current = { x: e.clientX, id: e.pointerId };
    moved.current = false;
  };
  const onPointerMove = (e) => {
    const st = press.current;
    if (!st) return;
    const dx = (e.clientX - st.x) / pageZoom();
    if (!moved.current && Math.abs(dx) > 6) {
      moved.current = true;
      setDragging(true);
      try { view.current?.setPointerCapture(st.id); } catch { /* not capturable: keep dragging without capture */ }
    }
    if (moved.current) setDrag(dx);
  };
  const onPointerEnd = (e) => {
    const st = press.current;
    press.current = null;
    if (!st || !moved.current) return;
    const dx = (e.clientX - st.x) / pageZoom();
    setDragging(false);
    setDrag(0);
    if (Math.abs(dx) > slot * 0.18) {
      setNudge((n) => n + 1);
      move(-Math.sign(dx) * Math.min(2, Math.max(1, Math.round(Math.abs(dx) / slot))));
    }
  };

  const arrow =
    'w-10 h-10 rounded-xl border border-slate-200 bg-white inline-flex items-center justify-center text-slate-800 shadow-[0_1px_2px_rgba(18,18,28,0.04)] transition-all duration-200 hover:bg-indigo-600 hover:border-indigo-600 hover:text-white hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_8px_18px_-8px_rgba(107,71,230,0.5)] active:scale-95';
  const reveal = seen ? 'hs-up' : 'opacity-0';
  const hold = { onMouseEnter: () => setPaused(true), onMouseLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) };
  const slideMs = reduced ? 0 : REVIEW_MS;
  // highlight changes animate, except during the invisible re-centre jump (otherwise the card would visibly dip)
  const tm = animate && !reduced ? 'duration-500' : 'duration-0';

  return (
    <section id="reviews" ref={section} className={`${WRAP} ${SECTION}`}>
      <div className={`mx-auto max-w-[640px] text-center ${reveal}`}>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-indigo-700">
          <Star className="w-3 h-3 fill-indigo-600 text-indigo-600" aria-hidden /> Reviews
        </span>
        <h2 className={`${H2} mt-4`}><Colored text={REVIEWS.h2} /></h2>
        <p className="mt-4 text-[13.5px] leading-relaxed text-slate-700">{REVIEWS.body}</p>
      </div>

      <div
        ref={view}
        {...hold}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
        className={`relative mt-8 overflow-hidden py-8 select-none touch-pan-y ${dragging ? 'cursor-grabbing' : 'cursor-grab'} ${reveal}`}
        style={{ visibility: width ? 'visible' : 'hidden' }}
      >
        <div
          className="flex items-stretch will-change-transform"
          style={{
            transform: `translate3d(${offset}px,0,0)`,
            transition: animate && !dragging ? `transform ${slideMs}ms cubic-bezier(0.22, 0.8, 0.28, 1)` : 'none',
          }}
        >
          {slides.map((r, i) => {
            const on = i === pos;
            const k = i % count;
            return (
              <div
                key={`${r.name}-${i}`}
                aria-hidden={i < count || i >= 2 * count ? true : undefined}
                onClick={() => { const d = i - posRef.current; if (d && Math.abs(d) <= 2) manual(d); }}
                className="shrink-0 px-2 sm:px-2.5"
                style={{ width: slot }}
              >
                <figure
                  className={`lp-card relative h-full overflow-hidden p-6 sm:p-7 flex flex-col rounded-3xl border bg-gradient-to-b from-white to-indigo-50/40 transition-[transform,opacity,box-shadow,border-color] ease-out ${tm} ${
                    on
                      ? 'z-10 scale-[1.04] opacity-100 border-indigo-300 shadow-[0_4px_10px_rgba(18,18,28,0.05),0_30px_60px_-22px_rgba(107,71,230,0.5)] ring-1 ring-indigo-200/70'
                      : 'scale-[0.95] opacity-70 border-indigo-100/80 shadow-[0_2px_4px_rgba(18,18,28,0.03),0_14px_32px_-22px_rgba(107,71,230,0.25)]'
                  }`}
                >
                  <span aria-hidden className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-300 via-indigo-600 to-indigo-300 transition-opacity ${tm} ${on ? 'opacity-100' : 'opacity-40'}`} />
                  <span aria-hidden className={`pointer-events-none absolute -top-2 right-5 font-serif text-[110px] leading-none select-none transition-colors ${tm} ${on ? 'text-indigo-300/80' : 'text-indigo-200/60'}`}>“</span>
                  <div className="flex gap-1" role="img" aria-label="5 out of 5 stars">
                    {[0, 1, 2, 3, 4].map((st) => (
                      <Star key={st} className={`w-[18px] h-[18px] fill-amber-400 text-amber-400 drop-shadow-[0_1px_1px_rgba(245,158,11,0.35)] ${seen ? 'hs-pop' : 'opacity-0'}`} style={delay(450 + k * 90 + st * 80)} />
                    ))}
                  </div>
                  <blockquote className="relative mt-5 flex-1 text-[14px] leading-[1.75] text-slate-800">{r.quote}</blockquote>
                  <figcaption className="mt-7 pt-5 border-t border-indigo-100 flex items-center gap-3.5">
                    {r.image ? (
                      <img src={r.image} alt={r.name} draggable={false} className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-white shadow-md" />
                    ) : (
                      <span className={`lp-icon w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-white text-[13px] font-semibold flex items-center justify-center shrink-0 ring-4 shadow-md transition-colors ${tm} ${on ? 'ring-indigo-200' : 'ring-indigo-100'}`}>
                        {r.name.split(' ').map((w) => w[0]).join('')}
                      </span>
                    )}
                    <span className="leading-tight">
                      <span className="block text-[14px] font-bold text-slate-900">{r.name}</span>
                      <span className="block text-[12px] text-slate-500 mt-1">{r.role},<br />{r.company}</span>
                    </span>
                  </figcaption>
                </figure>
              </div>
            );
          })}
        </div>
      </div>

      {/* controls: arrows + progress dots */}
      <div className="mt-1 flex items-center justify-center gap-4" {...hold}>
        <button type="button" aria-label="Previous reviews" onClick={() => manual(-1)} className={arrow}><ChevronLeft className="w-4 h-4" /></button>
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Review position">
          {items.map((r, i) => (
            <button
              key={r.name}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Review ${i + 1}`}
              onClick={() => goTo(i)}
              className={`relative before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] h-2 rounded-full transition-all duration-500 ${i === active ? 'w-8 bg-gradient-to-r from-indigo-500 to-indigo-700 shadow-[0_2px_8px_-1px_rgba(107,71,230,0.6)]' : 'w-2 bg-indigo-100 hover:bg-indigo-300'}`}
            />
          ))}
        </div>
        <button type="button" aria-label="Next reviews" onClick={() => manual(1)} className={arrow}><ChevronRight className="w-4 h-4" /></button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- faq */

export function Faq({ items = FAQS, heading = 'Frequently Asked Questions', id = 'faq', description }) {
  // One answer open at a time: opening a question closes the previous one (click the open one to close it). The first starts open.
  const [openIndex, setOpenIndex] = useState(0);
  const toggle = (i) => setOpenIndex((cur) => (cur === i ? -1 : i));
  // "1. Question text": the number gets its own fixed-width column so the answer lines up under the question text.
  const wide = items.some((it) => /^\d{2,}\.\s/.test(it.q));
  return (
    <section id={id} className={`${WRAP} ${SECTION}`}>
      <div className="mx-auto max-w-[620px] text-center">
        <h2 className={H2}>{heading}</h2>
        {description && <p className="mt-4 text-[13.5px] leading-relaxed text-slate-700">{description}</p>}
      </div>
      <div className="mt-10 max-w-[800px] mx-auto border-t border-slate-200">
        {items.map((item, i) => {
          const isOpen = openIndex === i;
          const m = item.q.match(/^(\d+\.)\s+([\s\S]*)$/);
          const num = m ? m[1] : null;
          const text = m ? m[2] : item.q;
          return (
            <div key={item.q} className={`border-b border-slate-200 transition-colors duration-300 ${isOpen ? 'bg-indigo-50/50' : 'bg-transparent'}`}>
              {/* every question is an H3 */}
              <h3 className="m-0">
                <button
                  type="button"
                  id={`faq-q-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => toggle(i)}
                  className={`group w-full flex items-center justify-between gap-4 px-3 sm:px-5 min-h-16 py-4 text-left text-[15px] sm:text-[17px] font-semibold leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${isOpen ? 'text-indigo-700' : 'text-slate-900 hover:text-indigo-700'}`}
                >
                  <span className="min-w-0 flex">
                    {num && <span className={`shrink-0 ${wide ? 'w-8 sm:w-9' : 'w-6 sm:w-7'}`}>{num}</span>}
                    <span className="min-w-0">{text}</span>
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-all duration-300 ${isOpen ? 'bg-indigo-600 border-indigo-600 text-white rotate-180' : 'bg-white border-slate-300 text-slate-800 group-hover:border-indigo-400'}`}
                    aria-hidden
                  >
                    {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  </span>
                </button>
              </h3>
              {/* the answer is always in the page (indexable); it is only collapsed visually */}
              <div
                id={`faq-a-${i}`}
                role="region"
                aria-labelledby={`faq-q-${i}`}
                inert={!isOpen}
                className={`grid motion-reduce:transition-none transition-[grid-template-rows,opacity] duration-500 ease-out ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
              >
                <div className="overflow-hidden">
                  <p className={`${num ? (wide ? 'pl-11 sm:pl-14' : 'pl-9 sm:pl-12') : 'pl-3 sm:pl-5'} pb-6 pr-12 sm:pr-16 text-[14px] sm:text-[15px] leading-[1.75] text-slate-700 break-words`}>{item.a}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- cta */

export function FinalCta() {
  return (
    <section className={`${WRAP} mt-14 sm:mt-20`}>
      <div
        className="relative overflow-hidden rounded-[28px] px-6 py-14 text-center text-white"
        style={{
          background:
            'radial-gradient(ellipse 420px 200px at 50% 0, rgba(129,104,238,0.55), transparent 70%), radial-gradient(ellipse 260px 160px at 100% 100%, rgba(59,91,219,0.45), transparent 70%), #170F3A',
        }}
      >
        <h2 className="text-[30px] sm:text-[40px] font-bold tracking-[-0.03em] leading-tight"><Colored text={FINAL_CTA.h2} dark /></h2>
        <p className="mx-auto mt-4 max-w-[560px] text-[13px] leading-relaxed text-indigo-200">{FINAL_CTA.body}</p>
        <div className="mt-7 flex justify-center">
          <Link to="/register" className="btn-3d btn-light-3d inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-white text-[13px] font-semibold text-indigo-900">
            Start For Free <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ page */

/* Full-width background band: gives each homepage section its own tone, all taken from the existing indigo / slate palette. */
const BAND_TONES = {
  // Sections alternate: white, light lavender gradient, white, light lavender gradient, ...
  struggling: 'bg-white', // 1
  meet: 'bg-[linear-gradient(135deg,#F8F7FE_0%,#EEEBFF_100%)] border-y border-indigo-100/70', // 2
  accountable: 'bg-white', // 3
  audiences: 'bg-[linear-gradient(135deg,#F8F7FE_0%,#EEEBFF_100%)] border-y border-indigo-100/70', // 4
  features: 'bg-white', // 5
  why: 'bg-[linear-gradient(135deg,#F8F7FE_0%,#EEEBFF_100%)] border-y border-indigo-100/70', // 6
};
function Band({ tone = 'white', blob, children }) {
  const blobs = { right: 'right-[-120px] top-[-80px]', left: 'left-[-140px] bottom-[-100px]' };
  return (
    <div className={`relative overflow-clip py-10 sm:py-[72px] [&>div>section]:!mt-0 ${BAND_TONES[tone]}`}>
      {blob && (
        <span
          aria-hidden
          className={`pointer-events-none absolute h-[320px] w-[320px] rounded-full blur-3xl ${blobs[blob]} bg-indigo-300/25`}
        />
      )}
      <div className="relative">{children}</div>
    </div>
  );
}

export default function Landing() {
  const { hash } = useLocation();
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q.replace(/^\d+\.\s*/, ''),
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.replace('#', ''));
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  return (
    <div className="home-zoom min-w-0 max-w-full pb-4 overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <div className="bg-gradient-to-b from-indigo-100/70 via-indigo-50/60 to-white pb-4 sm:pb-8"><Hero /></div>
      <Band tone="struggling"><StrugglingSection /></Band>
      <Band tone="meet" blob="left"><MeetSection /></Band>
      <Steps />
      <Band tone="accountable"><Accountable /></Band>
      <Band tone="audiences" blob="right"><CardGrid id="audiences" h2={AUDIENCES.h2} items={AUDIENCES.items} icons={[Building2, User, Users, Rocket, Code2, Network]} /></Band>
      <Band tone="features"><CardGrid id="features" h2={FEATURES.h2} items={FEATURES.items} icons={[FileSearch, BarChart3, Sparkles, MessageSquare, FileEdit, TrendingUp]} /></Band>
      <Band tone="why" blob="right"><CardGrid id="why" h2={WHY.h2} items={WHY.items} icons={[Layers, Scale, ScanSearch, Zap, Hand, MessagesSquare]} /></Band>
      <Compare />
      {REVIEWS_ENABLED && <Band tone="why" blob="right"><Reviews /></Band>}
      <Faq description="Quick answers about HireScop's AI recruitment software, candidate scoring and plans." />
      <FinalCta />
    </div>
  );
}
