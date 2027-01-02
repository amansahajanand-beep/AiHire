import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sparkles, ArrowRight, Timer, LayoutDashboard, Users, Briefcase, FileSearch, Bot, Activity,
  BarChart3, MessageSquare, FileEdit, TrendingUp, UserCheck, Plus, Minus, History, Lock, ClipboardCheck,
  Files, Target, ChevronLeft, ChevronRight, Star, Building2, User, Rocket, Code2, Network,
  Check, ScanSearch, Scale, Zap, Hand, MessagesSquare, Layers, Pause, Play,
} from 'lucide-react';
import { REVIEWS_ENABLED, HERO_VIDEO_SRC, HERO_VIDEO_POSTER, HERO_VIDEO_ALT, HERO_ALT, HERO_IMAGE_ALT } from '../config/site';
import {
  HERO, STRUGGLING, MEET, STEPS, ACCOUNTABLE, AUDIENCES, FEATURES, WHY, COMPARE, REVIEWS, FAQS, FINAL_CTA,
} from './landing/content';
import { PRODUCT_OFFERS } from '../config/productOffers';
import HeadJsonLd from '../components/seo/HeadJsonLd';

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
  // The reviews heading of /solutions/ai-high-volume-hiring-software, which shows this page's Reviews carousel.
  'What Hiring Teams Say About HireScop': 'Hiring Teams',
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

/* Phones: the 16:9 hero picture shrinks to about 340 px wide, so its text becomes unreadable. Below 640 px this real-text
   version of the same screen (same six candidates and scores as the picture) is shown instead; the picture and video are hidden. */
const PHONE_REC = {
  Recommended: 'Recommended',
  'Consider after Technical Interview': 'Consider after interview',
  'Below 60: Not Recommended': 'Not recommended',
};
function PhoneHeroMock() {
  return (
    <div className="sm:hidden relative mt-10 mx-auto max-w-[440px]" role="img" aria-label={HERO_IMAGE_ALT}>
      <div className="absolute inset-x-8 -bottom-5 h-20 rounded-[50%] blur-3xl" style={{ background: 'rgba(129,104,238,0.28)' }} aria-hidden />
      <div className="relative rounded-[22px] border border-slate-200/90 bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(31,20,80,0.35)]" aria-hidden>
        <div className="rounded-[17px] border border-slate-200/80 bg-white overflow-hidden text-left">
          <div className="relative flex items-center h-9 px-4 border-b border-slate-100 bg-slate-50/60">
            <span className="flex gap-1.5">
              {[0, 1, 2].map((i) => <span key={i} className="w-2 h-2 rounded-full bg-slate-200" />)}
            </span>
            <span className="absolute left-1/2 -translate-x-1/2 font-mono text-[10px] text-slate-700 bg-slate-100 rounded-md px-3 py-0.5 whitespace-nowrap">
              app.hirescop.com/resume-screening
            </span>
          </div>
          <div className="p-3.5">
            <p className="text-[17px] font-semibold leading-tight text-slate-900">Full Stack Developer</p>
            <p className="mt-1 font-mono text-[11px] text-slate-600">JOB-A10486 · Resume screening</p>
            <p className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" /> Analysis complete: 6 candidates ranked
            </p>
            <div className="mt-3 rounded-xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
              {candidates.map((c) => (
                <div key={c.rank} className={`flex items-center gap-3 px-3 py-2.5 ${c.rank === '01' ? 'bg-slate-50' : ''}`}>
                  <span className="max-[359px]:hidden w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold flex items-center justify-center shrink-0">{c.initials}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-[14px] font-semibold leading-tight text-slate-900">{c.name}</span>
                    <span className={`mt-1 inline-block max-w-full truncate rounded px-1.5 py-0.5 text-[11px] leading-tight ${REC_PILL[c.rec]}`}>{PHONE_REC[c.rec]}</span>
                  </span>
                  <span className="w-[52px] shrink-0 text-right">
                    <span className={`block text-[16px] font-bold leading-none tabular-nums ${TONE[c.tone].text}`}>{c.score}%</span>
                    <span className="mt-1.5 block h-1 rounded-full bg-slate-100 overflow-hidden">
                      <span className={`block h-full rounded-full ${TONE[c.tone].bar}`} style={{ width: `${c.score}%` }} />
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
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
    if (window.matchMedia?.('(max-width: 639px)').matches) return undefined; // phones show the readable mock-up below instead of the video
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
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const toggleVideo = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); } else { v.pause(); }
  };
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
        <span className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-white border border-indigo-100 text-[12px] font-medium text-indigo-700 shadow-sm">
          <Sparkles className="w-3 h-3" /> {HERO.tag}
        </span>

        <h1 className="mx-auto mt-7 max-w-[820px] text-[32px] sm:text-[46px] leading-[1.05] font-bold tracking-[-0.035em] text-slate-900">
          <Colored text={HERO.h1} />
        </h1>
        <p className="mx-auto mt-6 max-w-[640px] text-[13.5px] sm:text-[14.5px] leading-relaxed text-slate-800">{HERO.body}</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <StartFreeButton />
        </div>

        {HERO_VIDEO_SRC && <PhoneHeroMock />}
        {HERO_VIDEO_SRC ? (
          <div className="relative mt-10 hidden sm:block max-w-[1000px] mx-auto rounded-[22px] border border-slate-200/90 bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(31,20,80,0.35)]">
            {/* Landscape 16:9. The poster is a real <img> (with alt text) so it is indexable; the video plays over it. */}
            <div className="relative aspect-video overflow-hidden rounded-[17px] bg-slate-900">
              {/* LCP element: in the HTML from the start, high fetch priority, never lazy. Smaller WebP sizes for small screens. */}
              <img
                src={HERO_VIDEO_POSTER}
                srcSet="/hero-dashboard-poster-640.webp 640w, /hero-dashboard-poster-960.webp 960w, /hero-dashboard-poster-1280.webp 1280w"
                sizes="(min-width: 1024px) 1100px, 94vw"
                alt={HERO_VIDEO_ALT}
                width="1280"
                height="720"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
              {videoReady && (
                <video
                  ref={videoRef}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${playing ? 'opacity-100' : 'opacity-0'}`}
                  onPlaying={() => { setPlaying(true); setPaused(false); }}
                  onPause={() => setPaused(true)}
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
              {playing && (
                <button
                  type="button"
                  onClick={toggleVideo}
                  aria-label={paused ? 'Play video' : 'Pause video'}
                  className="absolute bottom-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-[#12121C]/70 text-white backdrop-blur transition hover:bg-[#12121C]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                >
                  {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
                </button>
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
/* Each picture is one file with a single `src` (no srcset), so its URL appears exactly once in the HTML. */

function SectionImage({ src, alt, priority = false, wide = false }) {
  const w = wide ? 1280 : 1152;
  // Soft rounded frame with a deep, diffuse shadow so the picture lifts off the page; the wide picture's own background is painted in the page's colours.
  return (
    <div className={`relative ${wide ? 'aspect-[1280/672]' : 'aspect-[8/5]'} w-full overflow-hidden rounded-[28px] border border-indigo-100 bg-[#F5F3FE] shadow-[0_34px_70px_-28px_rgba(31,20,80,0.5),0_10px_24px_-14px_rgba(31,20,80,0.18)]`}>
      <img
        src={src}
        alt={alt}
        width={w}
        height={wide ? 672 : 720}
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
      <ZigZagRow id="struggling" first visualCta h2={STRUGGLING.h2} body={STRUGGLING.body} visual={<SectionImage src="/images/struggling-candidates.webp" alt="Struggling to Find the Right Candidates" />} />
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

function StepImage({ active, warm = false }) {
  return (
    <div className="relative w-full aspect-[8/5] overflow-hidden rounded-2xl border border-indigo-100/80 bg-[#F5F2FE] shadow-[0_28px_60px_-24px_rgba(31,20,80,0.45)]">
      {/* Alt text is the step's title. */}
      {warm ? (
        // Wide screens: all five pictures sit stacked in the frame and only the active one is shown. Nothing is rebuilt when the step
        // changes, so there is no blank wait for a new picture to load, and the browser fetches all five as soon as the frame nears the screen.
        STEP_IMAGES.map(([src, alt], i) => (
          <img
            key={src}
            src={src}
            alt={alt}
            aria-hidden={i === active ? undefined : true}
            width="1152"
            height="720"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none"
            style={{ opacity: i === active ? 1 : 0 }}
          />
        ))
      ) : (
        <img
          src={STEP_IMAGES[active][0]}
          alt={STEP_IMAGES[active][1]}
          width="1152"
          height="720"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}

const STEP_STICKY_TOP = 88; // px from the top of the screen where the stacked step cards stick on phones (header is 64px)

/* Scroll-driven, nothing to click.
   Wide screens: the steps scroll past on the left while one picture stays pinned on the right and changes to match the step at the middle of the screen.
   Small screens: every step is a card with its own picture, and the cards stack up as you scroll. */
function Steps() {
  const [active, setActive] = useState(0);
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  const itemRefs = useRef([]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setWide(mq.matches);
    mq.addEventListener('change', sync);
    sync();
    return () => mq.removeEventListener('change', sync);
  }, []);

  // The step crossing a thin band at the middle of the screen is the active one.
  useEffect(() => {
    if (!wide) return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.step)); }),
      { rootMargin: '-49% 0px -49% 0px' },
    );
    itemRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [wide]);

  const label = (i, on) => <span className={`block font-mono text-[13px] font-semibold uppercase tracking-[0.14em] transition-colors sm:text-[15px] ${on ? 'text-indigo-600' : 'text-slate-500'}`}>Step 0{i + 1}</span>;
  const rule = <span className="mt-3 block h-0.5 w-full max-w-[220px] rounded-full bg-gradient-to-r from-indigo-500 to-blue-400" aria-hidden />;

  return (
    <section id="how-it-works" className={`w-[92%] xl:w-[82%] max-w-[1280px] mx-auto ${SECTION}`}>
      <div
        className="rounded-[32px] border border-indigo-100/80 px-3 pt-8 pb-8 sm:px-10 sm:pt-14 sm:pb-12"
        style={{
          background:
            'radial-gradient(rgba(107,71,230,0.13) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(180deg, #F4F1FF 0%, #F8F7FE 100%)',
        }}
      >
        <div className="text-center">
          <p className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white border border-indigo-100 font-mono text-[12px] tracking-[0.14em] uppercase text-indigo-600 shadow-sm">
            <span className="relative flex w-1.5 h-1.5">
              <span className="absolute inset-0 rounded-full bg-indigo-400 animate-ping" />
              <span className="relative w-1.5 h-1.5 rounded-full bg-indigo-500" />
            </span>
            How it works
          </p>
          <h2 className={`${H2} mt-3`}><Colored text={STEPS.h2} /></h2>
        </div>

        {wide ? (
          <div className="mt-10 grid grid-cols-[minmax(0,4.5fr)_minmax(0,7.5fr)] gap-10 text-left xl:gap-16">
            <ol>
              {STEPS.items.map((st, i) => {
                const on = i === active;
                return (
                  <li
                    key={st.title}
                    ref={(el) => { itemRefs.current[i] = el; }}
                    data-step={i}
                    aria-current={on ? 'step' : undefined}
                    className={`flex min-h-[34vh] flex-col justify-center border-l-2 py-6 pl-6 transition-colors duration-300 ${on ? 'border-indigo-500' : 'border-slate-200'}`}
                  >
                    {label(i, on)}
                    <h3 className={`mt-1 text-[28px] font-bold leading-tight tracking-[-0.02em] text-slate-950`}>{st.title.replace(/^\d+\.\s*/, '')}</h3>
                    <p className={`mt-3 text-[16px] leading-relaxed transition-colors duration-300 ${on ? 'text-slate-800' : 'text-slate-500'}`}>{st.body}</p>
                    <span className={`transition-opacity duration-300 ${on ? 'opacity-100' : 'opacity-0'}`} aria-hidden>{rule}</span>
                  </li>
                );
              })}
            </ol>
            <div className="self-start" style={{ position: 'sticky', top: 'calc(50vh - 13rem)' }}>
              <StepImage active={active} warm />
            </div>
          </div>
        ) : (
          <ol className="mt-8 flex flex-col gap-5 text-left">
            {STEPS.items.map((st, i) => (
              <li
                key={st.title}
                className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-[0_18px_40px_-22px_rgba(107,71,230,0.5)] sm:p-5"
                style={{ position: 'sticky', top: STEP_STICKY_TOP + i * 10 }}
              >
                {label(i, true)}
                <h3 className="mt-0.5 text-[19px] font-bold leading-tight tracking-[-0.02em] text-slate-950 sm:text-[22px]">{st.title.replace(/^\d+\.\s*/, '')}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-800">{st.body}</p>
                {rule}
                <div className="mt-4"><StepImage active={i} /></div>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-10 flex justify-center"><StartFreeButton tone="steps" /></div>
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

/* Shows **text** in bold (used by the comparison table); everything else is plain text. */
function RichText({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') ? <strong key={i} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong> : part,
  );
}

function Compare() {
  return (
    <section id="compare" className={`${WRAP} ${SECTION} mb-14 sm:mb-20`}>
      <h2 className={`${H2} text-center mx-auto max-w-[760px]`}><Colored text={COMPARE.h2} /></h2>
      <div className={`${CARD} border-slate-400! mt-11 overflow-x-auto`}>
        <table className="lp-table w-full table-fixed text-left text-[12px] max-[359px]:text-[11.5px] sm:text-[12.5px]">
          <caption className="sr-only">{COMPARE.h2}</caption>
          {/* From tablet width up the first column is wide enough for its one-line heading; the other two share the rest. */}
          <colgroup>
            <col className="max-sm:w-[35%] max-[359px]:w-[36%] md:w-[36%] lg:w-[28%]" />
            <col className="max-sm:w-[32.5%] max-[359px]:w-[32%]" />
            <col className="max-sm:w-[32.5%] max-[359px]:w-[32%]" />
          </colgroup>
          <thead>
            <tr className="bg-slate-50 text-slate-900">
              {COMPARE.head.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`px-2 max-[359px]:px-1 sm:px-5 py-3.5 sm:py-4 text-center font-extrabold tracking-tight text-[12px] sm:text-[14.5px] ${
                    i === 2 ? 'text-indigo-700 bg-indigo-100/70 border-b-2 border-indigo-500' : 'border-b-2 border-slate-400'} ${i === 0 ? 'border-r border-r-slate-300' : ''
                  }`}
                >
                  {i === 0 ? (
                    <span className="block bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-center text-[12px] max-sm:normal-case max-sm:tracking-normal sm:text-[13px] font-black uppercase tracking-[0.1em] text-transparent md:whitespace-nowrap">{h}</span>
                  ) : h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300">
            {COMPARE.rows.map(([a, b, c]) => (
              <tr key={a} className="align-top">
                <th scope="row" className="px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 leading-snug text-left font-bold text-slate-900 w-[24%] sm:w-[22%] break-words border-r border-slate-300">{a}</th>
                <td className="px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 leading-snug text-slate-700 w-[38%] sm:w-[39%] break-words"><RichText text={b} /></td>
                <td className="px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 leading-snug text-slate-800 bg-indigo-50/40 w-[38%] sm:w-[39%] break-words"><RichText text={c} /></td>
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

/* Continuously moving review showcase: an endless loop with the active card centred, enlarged and highlighted.
   Every review is rendered exactly once; each card is placed by its distance from the active one, and the card that
   wraps from one end to the other jumps without a transition (it is off screen on both sides).
   One timer drives the auto-advance; manual actions restart it.
   All reviews are real, selectable text (Select All and Copy include every one, not only the visible cards). */
export function Reviews({ items = REVIEWS.items, h2 = REVIEWS.h2, body = REVIEWS.body } = {}) {
  const section = useRef(null);
  const view = useRef(null);
  const count = items.length;

  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [nudge, setNudge] = useState(0); // bumped on manual actions so auto-advance waits a full interval
  const [width, setWidth] = useState(0);
  const [pos, setPos] = useState(0); // ever-growing step counter; the active review is pos modulo count
  const [prevPos, setPrevPos] = useState(0); // the step before the latest move (tells which card wrapped around)
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const posRef = useRef(0);
  const busy = useRef(false);
  const busyTimer = useRef(null);
  const press = useRef(null);
  const moved = useRef(false);

  const perView = width >= 860 ? 3 : width >= 560 ? 2 : 1;
  const slot = width ? (perView === 1 ? width * 0.84 : width / perView) : 0;
  const mod = (n) => ((n % count) + count) % count;
  const active = mod(pos);
  const offset = width / 2 - slot / 2 + drag;
  // where card `i` sits relative to the active one: -floor(count / 2) .. +ceil(count / 2) - 1
  const lowest = -Math.floor(count / 2);
  const rel = (i, p) => mod(i - p - lowest) + lowest;

  const setPosition = (v) => { setPrevPos(posRef.current); posRef.current = v; setPos(v); };

  // moves one slide at a time (a longer jump is a short chain of single slides)
  // `force` (arrow and dot clicks) interrupts a slide that is still settling, so a click is never ignored.
  const move = (delta, force = false) => {
    if (!delta) return;
    if (busy.current) {
      if (!force) return;
      clearTimeout(busyTimer.current);
    }
    busy.current = true;
    const dir = delta > 0 ? 1 : -1;
    let left = Math.abs(delta);
    const gap = reduced ? 30 : REVIEW_MS + 60;
    const step = () => {
      setPosition(posRef.current + dir);
      left -= 1;
      busyTimer.current = setTimeout(left > 0 ? step : () => { busy.current = false; }, gap);
    };
    step();
  };
  const manual = (delta) => { setNudge((n) => n + 1); move(delta, true); };
  const goTo = (i) => {
    let d = i - mod(posRef.current);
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
    window.getSelection?.()?.removeAllRanges();
    press.current = { x: e.clientX, id: e.pointerId };
    moved.current = false;
  };
  // Dragging anywhere slides the cards. A double click selects those words for copying (touch screens: long press).
  const selectWords = (e) => window.getSelection?.()?.selectAllChildren(e.currentTarget);
  const onPointerMove = (e) => {
    const st = press.current;
    if (!st) return;
    const dx = (e.clientX - st.x) / pageZoom();
    if (!moved.current && Math.abs(dx) > 6) {
      moved.current = true;
      setDragging(true);
      try { view.current?.setPointerCapture(st.id); } catch { /* not capturable: keep dragging without capture */ }
    }
    if (moved.current) setDrag(Math.max(-slot, Math.min(slot, dx)));
  };
  const onPointerEnd = (e) => {
    const st = press.current;
    press.current = null;
    if (!st || !moved.current) return;
    const dx = (e.clientX - st.x) / pageZoom();
    setDragging(false);
    setDrag(0);
    // a short pull is enough, and it works even while the last slide is still moving. One card per drag: the card
    // never follows further than one place, so a second step would jump.
    if (Math.abs(dx) > Math.min(40, slot * 0.12)) manual(-Math.sign(dx));
  };

  const arrow =
    'w-11 h-11 shrink-0 lg:h-10 lg:w-10 rounded-xl border border-slate-200 bg-white inline-flex items-center justify-center text-slate-800 shadow-[0_1px_2px_rgba(18,18,28,0.04)] transition-all duration-200 hover:bg-indigo-600 hover:border-indigo-600 hover:text-white hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_8px_18px_-8px_rgba(107,71,230,0.5)] active:scale-95';
  const reveal = seen ? 'hs-up' : 'opacity-0';
  const hold = { onMouseEnter: () => setPaused(true), onMouseLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) };
  const slideMs = reduced ? 0 : REVIEW_MS;
  const tm = reduced ? 'duration-0' : 'duration-500';

  return (
    <section id="reviews" ref={section} className={`${WRAP} ${SECTION}`}>
      <div className={`mx-auto max-w-[640px] text-center ${reveal}`}>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-indigo-700">
          <Star className="w-3 h-3 fill-indigo-600 text-indigo-600" aria-hidden /> Reviews
        </span>
        <h2 className={`${H2} mt-4`}><Colored text={h2} /></h2>
        <p className="mt-4 text-[13.5px] leading-relaxed text-slate-700">{body}</p>
      </div>

      <div
        ref={view}
        {...hold}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDragStart={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
        className={`relative mt-8 overflow-hidden py-8 touch-pan-y select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'} ${reveal}`}
        style={{ visibility: width ? 'visible' : 'hidden' }}
      >
        <div
          className="flex items-stretch will-change-transform"
          style={{
            transform: `translate3d(${offset}px,0,0)`,
            transition: dragging ? 'none' : `transform ${slideMs}ms cubic-bezier(0.22, 0.8, 0.28, 1)`,
          }}
        >
          {items.map((r, i) => {
            const d = rel(i, pos);
            const on = d === 0;
            const k = i;
            // the card that wraps from one end to the other must not slide across the visible area
            const wrapped = Math.abs(d - rel(i, prevPos)) > count / 2;
            return (
              <div
                key={r.name}
                onClick={() => { if (d && Math.abs(d) <= 2) manual(d); }}
                className="shrink-0 px-2 sm:px-2.5"
                style={{
                  width: slot,
                  zIndex: on ? 10 : undefined,
                  transform: `translate3d(${(d - i) * slot}px,0,0)`,
                  transition: wrapped ? 'none' : `transform ${slideMs}ms cubic-bezier(0.22, 0.8, 0.28, 1)`,
                  animation: wrapped ? `hs-wrap-in ${slideMs}ms ease-in both` : undefined,
                }}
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
                  <div className="flex gap-1" role="img" aria-label={`${r.rating} out of 5 stars`}>
                    {[0, 1, 2, 3, 4].map((st) => (
                      <span key={st} aria-hidden className={`relative block w-[18px] h-[18px] ${seen ? 'hs-pop' : 'opacity-0'}`} style={delay(450 + k * 90 + st * 80)}>
                        <Star className="absolute inset-0 w-[18px] h-[18px] fill-slate-200 text-slate-300" />
                        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.round(Math.min(1, Math.max(0, r.rating - st)) * 100)}%` }}>
                          <Star className="w-[18px] h-[18px] max-w-none fill-amber-400 text-amber-400 drop-shadow-[0_1px_1px_rgba(245,158,11,0.35)]" />
                        </span>
                      </span>
                    ))}
                  </div>
                  <blockquote className="relative mt-5 flex-1 text-[14px] leading-[1.75] text-slate-800 select-text" onDoubleClick={selectWords}>
                    {r.quote}
                  </blockquote>
                  <figcaption className="mt-7 pt-5 border-t border-indigo-100 flex items-center gap-3.5">
                    {r.image ? (
                      <img src={r.image} alt={r.name} draggable={false} className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-white shadow-md" />
                    ) : (
                      <span className={`lp-icon select-none w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-white text-[13px] font-semibold flex items-center justify-center shrink-0 ring-4 shadow-md transition-colors ${tm} ${on ? 'ring-indigo-200' : 'ring-indigo-100'}`}>
                        {r.name.split(' ').map((w) => w[0]).join('')}
                      </span>
                    )}
                    <span className="leading-tight select-text" onDoubleClick={selectWords}>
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
      <div className="mt-1 flex items-center justify-center gap-1 min-[375px]:gap-2 min-[414px]:gap-4 max-[359px]:gap-0" {...hold}>
        <button type="button" aria-label="Previous reviews" onClick={() => manual(-1)} className={arrow}><ChevronLeft className="w-4 h-4" /></button>
        <div className="flex items-center" role="tablist" aria-label="Review position">
          {items.map((r, i) => (
            <button
              key={r.name}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Review ${i + 1}`}
              onClick={() => goTo(i)}
              className="group flex h-11 w-9 max-[359px]:w-[30px] items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {/* The small dot is only the picture; the button around it (36 x 44 px) is the tap target. */}
              <span className={`block h-2 shrink-0 rounded-full transition-all duration-500 ${i === active ? 'w-8 bg-gradient-to-r from-indigo-500 to-indigo-700 shadow-[0_2px_8px_-1px_rgba(107,71,230,0.6)]' : 'w-2 bg-indigo-100 group-hover:bg-indigo-300'}`} />
            </button>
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

/* Product structured data, like the Features and Solutions pages. Description and picture are the home page's own (index.html). */
const PRODUCT_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: 'HireScop AI Recruitment Software',
  description: 'Discover smarter hiring with HireScop, an AI recruitment software and AI hiring platform for AI-powered talent acquisition and AI candidate assessment.',
  url: 'https://hirescop.com',
  image: 'https://hirescop.com/images/meet-hirescop-ai-recruitment-software.webp',
  brand: { '@type': 'Brand', name: 'HireScop' },
  offers: PRODUCT_OFFERS,
};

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
      <HeadJsonLd schema={PRODUCT_JSON_LD} />
      <HeadJsonLd schema={faqJsonLd} />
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
