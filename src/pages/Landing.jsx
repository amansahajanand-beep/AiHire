import { useEffect, useRef, useState } from 'react';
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
const PRIMARY_BTN =
  'btn-3d btn-primary-3d inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-white text-[13px] font-semibold';
const PRIMARY_BG = { background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' };
const SECTION = 'mt-24 sm:mt-28 scroll-mt-20';

/* Key words in each heading get a colour gradient (the heading text itself is unchanged for SEO). */
const HIGHLIGHTS = {
  [HERO.h1]: 'AI Recruitment Software',
  [MEET.h2]: 'AI Recruitment',
  [COMPARE.h2]: 'Traditional Recruitment vs AI Recruitment',
  [STRUGGLING.h2]: 'Right Candidates',
  [STEPS.h2]: 'AI Recruitment',
  [FEATURES.h2]: 'HireScop AI Recruitment',
  [WHY.h2]: 'HireScop',
  [ACCOUNTABLE.h2]: 'Clear and Accountable',
  [AUDIENCES.h2]: 'Staffing Agencies',
  [COMPARE.h2]: 'Traditional Recruitment vs AI Recruitment',
  [REVIEWS.h2]: 'Satisfied Recruiters',
  [FINAL_CTA.h2]: 'Smart Hiring',
};

function Colored({ text, dark = false }) {
  const hl = HIGHLIGHTS[text];
  const i = hl ? text.indexOf(hl) : -1;
  if (i < 0) return text;
  const tone = dark ? 'from-amber-300 to-yellow-300' : 'from-indigo-600 via-violet-600 to-blue-500';
  return (
    <>
      {text.slice(0, i)}
      <span className={`bg-gradient-to-r ${tone} bg-clip-text text-transparent`}>{hl}</span>
      {text.slice(i + hl.length)}
    </>
  );
}

function StartFreeButton({ className = '' }) {
  return (
    <Link to="/register" className={`${PRIMARY_BTN} ${className}`} style={PRIMARY_BG}>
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
    <div className="relative mt-16 max-w-[1040px] mx-auto">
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

function Hero() {
  const [playing, setPlaying] = useState(false);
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
      <div className={`${WRAP} relative pt-14 sm:pt-20 text-center`}>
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
          <div className="relative mt-14 max-w-[1000px] mx-auto rounded-[22px] border border-slate-200/90 bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(31,20,80,0.35)]">
            {/* Landscape 16:9. The poster is a real <img> (with alt text) so it is indexable; the video plays over it. */}
            <div className="relative aspect-video overflow-hidden rounded-[17px] bg-slate-900">
              <img
                src={HERO_VIDEO_POSTER}
                alt={HERO_ALT}
                width="1280"
                height="720"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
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
function SectionImage({ src, alt, priority = false, wide = false }) {
  return (
    <div className={`relative ${wide ? 'aspect-video' : 'aspect-[8/5]'} w-full overflow-hidden rounded-3xl border border-indigo-100/80 bg-[#F5F2FE] shadow-[0_24px_60px_-28px_rgba(31,20,80,0.4)]`}>
      <img
        src={src}
        alt={alt}
        width={wide ? 1280 : 1152}
        height="720"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
}

/* ------------------------------------------------------- zig-zag sections */

function ZigZagRow({ id, h2, body, cta, visual, reverse, first, children }) {
  return (
    <div id={id} className={`grid md:grid-cols-2 gap-8 md:gap-14 items-center scroll-mt-20 ${first ? '' : 'mt-20 sm:mt-24'}`}>
      <div className={reverse ? 'md:order-2' : ''}>
        <h2 className={H2}><Colored text={h2} /></h2>
        {body && <p className="mt-5 text-[13.5px] leading-relaxed text-slate-800">{body}</p>}
        {children}
        {cta && <div className="mt-7"><StartFreeButton /></div>}
      </div>
      <div className={reverse ? 'md:order-1' : ''}>{visual}</div>
    </div>
  );
}

function ZigZagIntro() {
  return (
    <section className={`${WRAP} ${SECTION}`}>
      <ZigZagRow id="struggling" first h2={STRUGGLING.h2} body={STRUGGLING.body} cta visual={<SectionImage src="/images/struggling-candidates.webp" alt="HireScop turns 248 unreviewed applications into a ranked shortlist of top candidates" />} />
      <ZigZagRow id="meet" h2={MEET.h2} body={MEET.body} reverse visual={<SectionImage src="/images/meet-hirescop-ai-recruitment-software.webp" alt={HERO_ALT} wide />} />
    </section>
  );
}

const STEP_ICONS = [Files, FileSearch, Target, BarChart3, UserCheck];

const delay = (ms) => ({ animationDelay: `${ms}ms` });

/* One landscape image per step; the one for the active step is shown (all stay in the page for indexing). */
const STEP_IMAGES = [
  ['/images/step-1-add-job-and-resumes.webp', 'Step 1: add a job description and upload candidate resumes in HireScop AI recruitment software'],
  ['/images/step-2-ai-analyses-resumes.webp', 'Step 2: HireScop AI analyses every resume against the job requirements'],
  ['/images/step-3-candidate-match-score.webp', 'Step 3: HireScop gives each candidate a 0 to 100 match score'],
  ['/images/step-4-ranked-candidate-list.webp', 'Step 4: review the ranked candidate list in HireScop'],
  ['/images/step-5-you-decide.webp', 'Step 5: the recruiter decides who moves forward in HireScop'],
];

function StepImage({ active }) {
  return (
    <div className="relative aspect-[8/5] w-full overflow-hidden rounded-2xl border border-indigo-100/80 bg-[#F5F2FE] shadow-[0_24px_50px_-22px_rgba(31,20,80,0.4)]">
      {STEP_IMAGES.map(([src, alt], i) => (
        <img
          key={src}
          src={src}
          alt={alt}
          width="1152"
          height="720"
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out ${i === active ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'}`}
        />
      ))}
    </div>
  );
}

function Steps() {
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(() => (typeof IntersectionObserver === 'undefined' ? new Set(STEPS.items.map((_, i) => i)) : new Set()));
  const refs = useRef([]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const focus = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number(e.target.dataset.index));
        });
      },
      { rootMargin: '-40% 0px -45% 0px' },
    );
    const reveal = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = Number(e.target.dataset.index);
            setSeen((prev) => (prev.has(i) ? prev : new Set(prev).add(i)));
            reveal.unobserve(e.target);
          }
        });
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    refs.current.forEach((el) => {
      if (el) {
        focus.observe(el);
        reveal.observe(el);
      }
    });
    return () => {
      focus.disconnect();
      reveal.disconnect();
    };
  }, []);

  const last = STEPS.items.length - 1;
  return (
    <section id="how-it-works" className={`${WRAP} ${SECTION}`}>
      <div
        className="rounded-[32px] border border-indigo-100/80 px-5 py-10 sm:px-10 sm:py-14"
        style={{
          background:
            'radial-gradient(rgba(107,71,230,0.13) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(180deg, #F4F1FF 0%, #F8F7FE 100%)',
        }}
      >
        <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 md:gap-14">
          <div className="md:sticky md:top-28 md:self-start">
            <p className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white border border-indigo-100 font-mono text-[10px] tracking-[0.14em] uppercase text-indigo-600 shadow-sm">
              <span className="relative flex w-1.5 h-1.5">
                <span className="absolute inset-0 rounded-full bg-indigo-400 animate-ping" />
                <span className="relative w-1.5 h-1.5 rounded-full bg-indigo-500" />
              </span>
              How it works
            </p>
            <h2 className={`${H2} mt-5`}><Colored text={STEPS.h2} /></h2>
            <div className="mt-7"><StartFreeButton /></div>
            <div className="mt-10 hidden md:block max-w-[420px]">
              <StepImage active={active} />
            </div>
          </div>

          <ol className="relative space-y-5 md:space-y-12">
            {STEPS.items.map((step, i) => {
              const Icon = STEP_ICONS[i];
              const on = i === active;
              const passed = i < active;
              const shown = seen.has(i);
              return (
                <li
                  key={step.title}
                  data-index={i}
                  ref={(el) => { refs.current[i] = el; }}
                  className={`relative md:pl-[60px] transition-all duration-700 ease-out ${shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                >
                  {i < last && (
                    <span className="hidden md:block absolute left-[19px] top-11 -bottom-12 w-px bg-indigo-100" aria-hidden>
                      <span className={`block w-full bg-gradient-to-b from-indigo-500 to-indigo-400 transition-all duration-1000 ease-out ${passed ? 'h-full' : 'h-0'}`} />
                    </span>
                  )}
                  <span className="hidden md:block absolute left-0 top-1 w-10 h-10">
                    {on && <span className="absolute inset-0 rounded-xl bg-indigo-400/40 animate-ping" aria-hidden />}
                    <span
                      className={`relative flex w-10 h-10 rounded-xl items-center justify-center border transition-all duration-300 ${
                        on
                          ? 'bg-indigo-600 border-indigo-600 text-white scale-110 shadow-[0_8px_20px_-6px_rgba(107,71,230,0.8)]'
                          : passed
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-600'
                            : 'bg-white border-slate-200 text-slate-400'
                      }`}
                    >
                      {passed ? <Check className="w-4 h-4" strokeWidth={2.4} /> : <Icon className="w-4 h-4" strokeWidth={1.8} />}
                    </span>
                  </span>
                  <div
                    className={`rounded-2xl border bg-white p-5 transition-all duration-500 ${
                      on
                        ? 'border-indigo-300 md:translate-x-1 shadow-[0_0_0_4px_rgba(107,71,230,0.08),0_18px_40px_-18px_rgba(107,71,230,0.45)]'
                        : 'border-slate-200/80 shadow-[0_1px_2px_rgba(18,18,28,0.04)] md:opacity-70'
                    }`}
                  >
                    <p className={`font-mono text-[10px] tracking-[0.14em] uppercase transition-colors ${on ? 'text-indigo-600' : 'text-slate-400'}`}>
                      Step 0{i + 1}
                    </p>
                    <h3 className="mt-2 text-[15.5px] font-semibold tracking-tight text-slate-900">{step.title.replace(/^\d+\.\s*/, '')}</h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-slate-800">{step.body}</p>
                    <span className={`mt-4 block h-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-blue-400 transition-all duration-700 ease-out ${on ? 'w-full opacity-100' : 'w-0 opacity-0'}`} aria-hidden />
                  </div>
                </li>
              );
            })}
          </ol>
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
                  <h3 className="text-[13.5px] font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-slate-700">{item.body}</p>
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
              <p className="mt-2 text-[12.5px] leading-relaxed text-slate-700">{item.body}</p>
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
                  className={`w-1/3 h-16 sm:h-[72px] px-2 sm:px-5 py-0 align-middle text-center leading-tight transition-colors duration-200 ${
                    i === 0
                      ? // the label column: a small spaced-out caps caption, so it reads as "what is being compared"
                        'text-[10.5px] sm:text-[12px] font-bold uppercase tracking-[0.12em] text-slate-700 bg-slate-50 border-b-[4px] border-slate-300'
                      : i === 2
                        ? 'font-extrabold tracking-tight text-[13px] sm:text-[17px] text-white bg-gradient-to-b from-[#7B5CF0] to-[#6B47E6] border-b-[4px] border-indigo-800'
                        : 'font-extrabold tracking-tight text-[13px] sm:text-[17px] text-slate-900 bg-slate-100 border-b-[4px] border-slate-300 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300'
                  }`}
                >
                  {i === 0 ? <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text font-extrabold text-transparent">{h}</span> : h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {COMPARE.rows.map(([a, b, c]) => (
              <tr key={a} className="align-middle">
                <th scope="row" className="px-2.5 sm:px-5 py-3 sm:py-3.5 text-center font-semibold text-slate-900 w-[24%] sm:w-[22%] break-words">{a}</th>
                <td className="px-2.5 sm:px-5 py-3 sm:py-3.5 text-center text-slate-700 w-[38%] sm:w-[39%] break-words">{b}</td>
                <td className="px-2.5 sm:px-5 py-3 sm:py-3.5 text-center text-slate-800 bg-indigo-50/40 w-[38%] sm:w-[39%] break-words">{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- reviews */

export function Reviews() {
  const section = useRef(null);
  const track = useRef(null);
  const [seen, setSeen] = useState(false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = REVIEWS.items.length;

  const step = () => {
    const el = track.current;
    const first = el?.children[0];
    return first ? first.getBoundingClientRect().width + 14 : 0;
  };
  const goTo = (i) => {
    const el = track.current;
    if (!el) return;
    scrollTrack(Math.min(cardLeft(Math.max(0, Math.min(i, count - 1))), el.scrollWidth - el.clientWidth));
  };
  // Both arrows loop: "next" on the last review jumps to the first, "previous" on the first jumps to the last.
  const snapTimer = useRef(null);
  const scrollTrack = (left) => {
    const el = track.current;
    if (!el) return;
    // With mandatory scroll-snap a smooth scroll to the left is pulled back to the current card (the "<" arrow did
    // nothing), so snapping is switched off while the arrow's scroll runs and restored right after it.
    el.style.scrollSnapType = 'none';
    el.scrollTo({ left, behavior: 'smooth' });
    clearTimeout(snapTimer.current);
    snapTimer.current = setTimeout(() => { el.style.scrollSnapType = ''; }, 700);
  };
  const cardLeft = (i) => {
    const el = track.current;
    const card = el?.children[i];
    return card ? card.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft : 0;
  };
  const scrollBySteps = (dir) => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    let cur = 0;
    for (let i = 0; i < count; i += 1) if (cardLeft(i) <= el.scrollLeft + 8) cur = i;
    let left;
    if (dir > 0) left = el.scrollLeft >= max - 4 ? 0 : Math.min(cardLeft(cur + 1), max);
    else left = el.scrollLeft <= 4 ? max : cardLeft(Math.max(cur - (el.scrollLeft - cardLeft(cur) > 8 ? 0 : 1), 0));
    scrollTrack(left);
  };
  const onScroll = () => {
    const el = track.current;
    const s = step();
    if (el && s) setIndex(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / s))));
  };

  // reveal the cards when the section scrolls into view
  useEffect(() => {
    const el = section.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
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

  // gentle auto-advance; pauses on hover / focus / touch and is off for reduced motion
  useEffect(() => {
    if (!seen || paused) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => scrollBySteps(1), 4500);
    return () => clearInterval(id);
  }, [seen, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const arrow =
    'w-10 h-10 rounded-xl border border-slate-200 bg-white inline-flex items-center justify-center text-slate-800 shadow-[0_1px_2px_rgba(18,18,28,0.04)] transition-all duration-200 hover:bg-indigo-600 hover:border-indigo-600 hover:text-white hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_8px_18px_-8px_rgba(107,71,230,0.5)] active:scale-95';
  const reveal = seen ? 'hs-up' : 'opacity-0';

  return (
    <section id="reviews" ref={section} className={`${WRAP} ${SECTION}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className={reveal}>
          <h2 className={`${H2} max-w-[560px]`}><Colored text={REVIEWS.h2} /></h2>
          <p className="mt-4 text-[13px] text-slate-700">{REVIEWS.body}</p>
        </div>
        <div
          className={`flex gap-2 shrink-0 ${reveal}`}
          style={delay(150)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <button type="button" aria-label="Previous reviews" onClick={() => scrollBySteps(-1)} className={arrow}><ChevronLeft className="w-4 h-4" /></button>
          <button type="button" aria-label="Next reviews" onClick={() => scrollBySteps(1)} className={arrow}><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      <div
        ref={track}
        onScroll={onScroll}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        className="mt-9 -mx-1 px-1 pt-1 pb-3 flex gap-3.5 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {REVIEWS.items.map((r, i) => (
          <div
            key={r.name}
            className={`snap-start shrink-0 basis-[88%] sm:basis-[calc(50%-7px)] lg:basis-[calc(33.333%-10px)] ${reveal}`}
            style={delay(250 + i * 130)}
          >
          <figure className={`${CARD} lp-card h-full p-5 flex flex-col hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between">
              <div className="flex gap-0.5" role="img" aria-label="5 out of 5 stars">
                {[0, 1, 2, 3, 4].map((s) => (
                  <Star key={s} className={`w-3.5 h-3.5 fill-amber-400 text-amber-400 ${seen ? 'hs-pop' : 'opacity-0'}`} style={delay(550 + i * 130 + s * 90)} />
                ))}
              </div>
              <span className="font-serif text-[34px] leading-none text-indigo-100 select-none" aria-hidden>“</span>
            </div>
            <blockquote className="mt-3 flex-1 text-[12.5px] leading-relaxed text-slate-800">{r.quote}</blockquote>
            <figcaption className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3">
              {r.image ? (
                <img src={r.image} alt={r.name} className="w-10 h-10 rounded-full object-cover shrink-0" />
              ) : (
                <span className="lp-icon w-10 h-10 rounded-full bg-gradient-to-br from-indigo-50 to-indigo-100 text-indigo-700 text-[11.5px] font-semibold flex items-center justify-center shrink-0 ring-2 ring-white shadow-sm">
                  {r.name.split(' ').map((w) => w[0]).join('')}
                </span>
              )}
              <span className="leading-tight">
                <span className="block text-[12.5px] font-semibold text-slate-900">{r.name}</span>
                <span className="block text-[11px] text-slate-700 mt-0.5">{r.role}, {r.company}</span>
              </span>
            </figcaption>
          </figure>
          </div>
        ))}
      </div>

      {/* progress dots */}
      <div className="mt-4 flex items-center justify-center gap-1.5" role="tablist" aria-label="Review position">
        {REVIEWS.items.map((r, i) => (
          <button
            key={r.name}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Review ${i + 1}`}
            onClick={() => goTo(i)}
            className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? 'w-6 bg-indigo-600' : 'w-1.5 bg-slate-300 hover:bg-indigo-300'}`}
          />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- faq */

export function Faq({ items = FAQS, heading = 'Frequently Asked Questions', id = 'faq' }) {
  const [open, setOpen] = useState(0);
  return (
    <section id={id} className={`${WRAP} ${SECTION}`}>
      <h2 className={`${H2} text-center`}>{heading}</h2>
      <div className={`${CARD} mt-10 max-w-[760px] mx-auto overflow-hidden divide-y divide-slate-100`}>
        {items.map((item, i) => {
          const isOpen = open === i;
          return (
            <div key={item.q}>
              {/* every question is an H3 */}
              <h3 className="m-0">
                <button
                  type="button"
                  id={`faq-q-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className={`w-full flex items-center justify-between gap-4 px-5 min-h-14 py-3 text-left text-[13.5px] sm:text-[14px] font-semibold transition-colors ${isOpen ? 'text-indigo-700' : 'text-slate-900 hover:text-indigo-700'}`}
                >
                  <span>{item.q}</span>
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors ${isOpen ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800'}`}
                    aria-hidden
                  >
                    {isOpen ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  </span>
                </button>
              </h3>
              {/* the answer is always in the page (indexable); it is only collapsed visually */}
              <div
                id={`faq-a-${i}`}
                role="region"
                aria-labelledby={`faq-q-${i}`}
                inert={!isOpen}
                className={`grid transition-[grid-template-rows] duration-500 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 -mt-1 text-[12.5px] leading-relaxed text-slate-800 max-w-[640px]">{item.a}</p>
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
    <section className={`${WRAP} mt-24`}>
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
    <div className="min-w-0 max-w-full pb-4 overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <Hero />
      <ZigZagIntro />
      <Steps />
      <Accountable />
      <CardGrid id="audiences" h2={AUDIENCES.h2} items={AUDIENCES.items} icons={[Building2, User, Users, Rocket, Code2, Network]} />
      <CardGrid id="features" h2={FEATURES.h2} items={FEATURES.items} icons={[FileSearch, BarChart3, Sparkles, MessageSquare, FileEdit, TrendingUp]} />
      <CardGrid id="why" h2={WHY.h2} items={WHY.items} icons={[Layers, Scale, ScanSearch, Zap, Hand, MessagesSquare]} />
      <Compare />
      {REVIEWS_ENABLED && <Reviews />}
      <Faq />
      <FinalCta />
    </div>
  );
}
