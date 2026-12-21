import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Pause, Play, BarChart3, Briefcase, Building2, ClipboardCheck, FileSearch, Files, Flag,
  GraduationCap, Handshake, Layers, ListChecks, MessageSquareText, Rocket, Search, Share2,
  Sparkles, Target, TrendingUp, UserCheck, Users,
} from 'lucide-react';
import { ROUTE_TITLES } from '../../config/routeTitles';
import { Faq, Reviews } from '../Landing';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';

const WRAP = 'w-[92%] max-w-[1200px] mx-auto';

const PATH = '/features/ai-resume-screening-software';
// This page's own product video (scripts/screening-video): the dashboard workflow, not the homepage's demo.
const VIDEO_SRC = '/ai-resume-screening.mp4';
const VIDEO_POSTER = '/ai-resume-screening-poster.jpg';
const META_DESCRIPTION =
  'AI resume screening software that matches resumes to your job needs, scores every candidate and helps you shortlist faster. Start free with HireScop.';

/* Content: taken from "Feature_AI Resume Screening Software - DD.pdf", in the order of the PDF. */

const KNOW = [
  { icon: Search, title: 'What Recruiters Look For', body: 'Recruiters analyse a person’s skills, work experience, academic background and career history. Different jobs require different skill sets – so first identify which skills and qualifications are essential for each position.' },
  { icon: Sparkles, title: 'How AI Changes the First Review', body: 'AI analyses applicants’ CVs to identify both relevant skills and missing qualifications. Recruiters spend less time analysing CVs and more time assessing appropriate applicants.' },
];

const PAINS = [
  { title: 'Hours Lost on Unsuitable Applications', body: 'Many applicants apply for roles without the correct skills and qualifications. Recruiters continue to open and scan every resume rather than targeting those appropriate for a role and wasting valuable time.' },
  { title: 'Strong Candidates Get Overlooked', body: 'Good candidates may describe skills differently from your job description. Fast screening processes can fail to recognise suitable experience – and overlook good applicants.' },
  { title: 'Different Reviewers, Different Decisions', body: 'Recruiters may judge candidates based on different criteria, such as job titles or skills. Without shared standards, comparing candidates and making consistent decisions becomes difficult.' },
];

const STEPS = [
  { icon: Briefcase, title: 'Add Your Job Requirements', body: 'Tell HireScop what is required for your job, such as skills, experience and qualifications. Clear requirements lead to more useful results.' },
  { icon: Files, title: 'Upload Candidate Resumes', body: <>Add the resumes you have collected. Our <strong>AI CV screening tool</strong> reads each CV and identifies relevant information relating to your job requirements.</> },
  { icon: Target, title: 'Get AI Match Scores', body: <>The <strong>AI resume scanning tool</strong> analyses each job applicant against your requirements and provides a score from 0 to 100. A higher score points to a closer match.</> },
  { icon: UserCheck, title: 'Shortlist With Confidence', body: <>Review the report, check the strengths and decide who moves forward. You can do your <strong>AI resume screening online</strong>, from your first upload to your shortlist.</> },
];

const REPORT = [
  { icon: ClipboardCheck, title: 'Candidate Report and Executive Summary', body: 'Before viewing a candidate’s resume you can obtain a summary of key information relating to that candidate. Review key details and share summaries with hiring managers.' },
  { icon: BarChart3, title: '100-Point Evaluation', body: 'See how each candidate matches job requirements on a 100-point scale. Compare candidates using this common method.' },
  { icon: Flag, title: 'Candidate Strengths and Risk / Gap Flags', body: 'Identify candidate strengths and missing qualifications. Review each gap before making shortlisting decisions.' },
  { icon: TrendingUp, title: 'Career Progression Insights', body: 'Analyse a candidate’s career, roles, responsibilities and work experience throughout their career.' },
  { icon: MessageSquareText, title: 'Role-Specific Interview Questions', body: 'Prepare for interviews with questions relating to a particular job role. Verify candidate skills and clarify experience gaps.' },
  { icon: FileSearch, title: 'Candidate-to-Job Match Analysis', body: 'Compare candidate skills, qualifications and experience with your job description. Identify matching requirements and missing skills to shortlist appropriate candidates.' },
];

const FEATURES = [
  { icon: Briefcase, title: 'Job-Based Resume Matching', body: 'Compare each resume with job requirements. Assess applicants on skill set, and relevant experience and qualifications needed for the role.' },
  { icon: Target, title: 'Clear Match Score From 0 to 100', body: 'Get a match score from 0 to 100 for every candidate. Use this information to recognise appropriate profiles and determine which candidates’ CVs you should look at.' },
  { icon: ListChecks, title: 'Candidate Ranking and Shortlisting', body: 'Rank candidates based on match scores. Identify suitable profiles and shortlist candidates for further consideration in the next hiring stage.' },
  { icon: Share2, title: 'Ready-to-Share Candidate Reports', body: 'Share candidate summaries and strengths with hiring managers. Review key details without reading lengthy reports.' },
  { icon: Flag, title: 'Gap Checks Before the Interview', body: 'Before conducting interviews recognise any areas where candidates may lack particular skills. Use these insights to prepare relevant interview questions.' },
  { icon: MessageSquareText, title: 'Interview Preparation Support', body: 'Generate role-specific interview questions for particular job role to assess required skills, experience and job suitability.' },
];

const COMPARE = [
  ['First review', 'Recruiters open and review resumes one by one.', 'HireScop compares resumes with job requirements and identifies matching candidates.'],
  ['Time and effort', 'Reviewing every application takes hours and delays hiring.', 'Our AI engine handles initial screening, saving time for candidate evaluation and interviews.'],
  ['Consistency', 'Evaluation criteria may vary between recruiters.', 'Every candidate is evaluated against the same job requirements.'],
  ['Comparing candidates', 'Recruiters use notes or spreadsheets to compare profiles.', 'Match scores from 0 to 100 make candidate comparison easier.'],
  ['Understanding strengths', 'Quick reviews can miss relevant skills and experience.', 'Candidate reports and summaries highlight key strengths.'],
  ['Finding gaps', 'Missing skills may go unnoticed until interviews.', 'Risk and gap flags highlight areas that need further review.'],
  ['Interview preparation', 'Recruiters prepare interview questions manually.', 'Role-specific interview questions help assess relevant skills and experience.'],
  ['Sharing decisions', 'Recruiters repeat candidate details through calls and messages.', 'Candidate reports help recruiters share evaluation details with hiring managers.'],
];

const DIFFERENT = [
  { icon: Search, title: 'Reasons You Can Read', body: 'Understand the reasons for a candidate’s score and analyse both the positives and areas for development instead of just looking at scores.' },
  { icon: Handshake, title: 'From First Screen to First Interview', body: 'Identify suitable candidates for the job role and prepare interview questions based on information obtained from screening.' },
  { icon: Layers, title: 'Extra Depth Only When You Need It', body: 'Both Starter and Growth users can buy the Advanced Intelligence add-on for one month. Add advanced features during busy hiring periods without a long-term commitment.' },
];

const WHY = [
  { title: 'Shortlist Faster', body: 'Find matching candidates without manually reviewing every application. Spend more time interviewing suitable candidates.' },
  { title: 'Evaluate Every Applicant Against the Same Criteria', body: 'As automated resume screening software using AI, HireScop compares each candidate’s profile to your job requirements for consistent evaluation.' },
  { title: 'Understand the Reason Behind Each Score', body: 'AI screening of resume details highlights matching skills, qualifications and experience. Review supporting details behind every match score.' },
  { title: 'Keep the Final Hiring Decision in Your Hands', body: 'Whilst AI can assess applicants for you, it is up to you to select and/or decline candidate for interview.' },
  { title: 'Try Before You Spend', body: 'Before committing to a subscription, test HireScop with real candidate data on our Free plan. Evaluate screening results before choosing a paid plan.' },
  { title: 'Plans That Match Your Hiring Volume', body: 'Select a plan to suit how many candidates you want to screen each month. Upgrade as your hiring volume and recruitment requirements grow.' },
];

const AUDIENCES = [
  { icon: Building2, title: 'Recruitment Agencies', body: 'Screen candidates’ details against specified job roles to produce targeted lists of appropriate candidates.' },
  { icon: Users, title: 'HR and Talent Acquisition Teams', body: 'Help recruiters and hiring managers review candidates using consistent evaluation criteria.' },
  { icon: Rocket, title: 'Startups and Small Businesses', body: 'Use an AI-powered resume screening tool to review applications faster without a large HR team.' },
  { icon: UserCheck, title: 'Hiring Managers', body: 'Review candidate skills, strengths, experience and qualifications before interviews. Prepare questions relating to the role for which they are applying.' },
  { icon: GraduationCap, title: 'Campus and Entry-Level Recruiters', body: 'Compare prospective employees including fresh graduates or no work experience with the skills and criteria needed for a role.' },
  { icon: Briefcase, title: 'Founders and Business Owners', body: 'Review candidate summaries and identify relevant applicants without spending hours screening resumes.' },
];

const TESTIMONIALS = [
  { stars: 5, quote: 'We used to open every single resume by hand, and a busy job post could eat our whole afternoon. With this AI resume screening software, I upload the CVs and the match scores come back in minutes. I now interview the top-scoring people first, and my day feels much lighter.', name: 'Priya Nair', role: 'Talent Acquisition Specialist, Recruitment Agency' },
  { stars: 5, quote: 'Two of our recruiters used to shortlist very differently. One went by job titles and the other went by skills. Now everyone works from the same job requirements, so the AI resume screening tool scores everyone the same way. Our hiring managers have noticed that our shortlists are more consistent.', name: 'Marcus Hale', role: 'HR Manager, Growing Tech Company' },
  { stars: 4, quote: 'As a small startup we don\'t have an HR team. I was screening resumes late at night after my regular work. The AI resume scanning tool gives me a score and a short summary for each candidate, so I can see who is worth a call. It\'s simple, and I didn\'t need any training to use it. I\'d like a few more filter options, but it has already saved me a lot of time.', name: 'Rohan Mehta', role: 'Founder, Early-Stage Startup' },
  { stars: 5, quote: 'What I like most is that the score comes with reasons. The report lists a candidate\'s strengths and flags gaps, such as a missing certification. I can send the summary to a hiring manager without writing anything up myself. This AI resume screener has cut our back-and-forth on decisions.', name: 'Sophie Williams', role: 'Senior Recruiter, Staffing Agency' },
  { stars: 4, quote: 'We were worried that good candidates were being missed because they described their skills differently from our job description. This AI CV screening tool picks up relevant experience even when the wording doesn\'t match. We found a few strong people we might have skipped before. The interview questions it suggests for each role are a nice bonus.', name: 'Anita Rao', role: 'Talent Acquisition Lead, Mid-Size Company' },
  { stars: 5, quote: 'I\'m a hiring manager, and I used to get a stack of resumes with no context. Now I read the executive summary first and then decide whom to look at in more detail. The gap flags help me prepare my questions before the interview. This AI resume screening software makes me feel prepared. I still make the final decision myself, which is how I want it.', name: 'James Parker', role: 'Hiring Manager, Operations' },
  { stars: 5, quote: 'We recruit freshers in large batches during campus drives, and the volume used to overwhelm us. We tried the free plan on a real batch first and compared the results with our own shortlist, and they were very close. The AI resume screening online workflow takes us from upload to shortlist in one place. We upgraded the following month.', name: 'Kavya Sharma', role: 'Campus Recruitment Coordinator, HR Team' },
];

const FAQ_PAIRS = [
  ['1. What is AI resume screening software and how does it help?', 'AI resume screening software compares candidate resumes with job requirements. HireScop then provides each applicant with a ‘match’ score (between 0 and 100) together with relevant information. Identify suitable profiles faster and save time when screening resumes.'],
  ['2. Is HireScop\'s AI resume screening software free to use?', 'Yes, HireScop offers a Free plan with 10 profile screenings per month and no credit card required. If you need AI resume screening software free of cost, start with Candidate Reports, Executive Summaries and Candidate Strengths. Upgrade for more screenings and advanced insights.'],
  ['3. How does an AI resume scanner read and score a resume?', 'An AI resume scanner extracts skills, experience and qualifications from resumes. HireScop\'s AI resume scanning tool compares these details with job requirements and assigns a match score. AI screening of resume details supports candidate evaluation, while Recruiters then check key details relating to candidates.'],
  ['4. Can I use HireScop as an AI CV screening tool?', 'Yes, HireScop works as an AI CV screening tool to compare CVs with job requirements. Start with the Free plan if you need CV screening software free to test. Examine reports and key points for real candidate profiles.'],
  ['5. How is an AI-powered resume screening tool different from basic resume scanning software?', 'Basic resume scanning software mainly identifies matching keywords. An AI-powered resume screening tool like HireScop compares candidate skills, qualifications and experience with job requirements. It provides match scores and supporting reports to help recruiters evaluate suitable candidates and make hiring decisions.'],
  ['6. Can I run an AI resume screening test before buying a plan?', 'Yes, use your free monthly screenings to run an AI resume screening test. Compare results with your own candidate evaluation. Resume testing software helps assess how closely candidates match job requirements, not test applicants.'],
  ['7. Is the AI resume reader useful for hiring managers?', 'Yes, the AI resume reader creates short summaries and highlights candidate strengths. It supports automated CV analysis for recruiters and helps hiring managers review candidate details and provide focused feedback.'],
  ['8. Can job seekers use HireScop for an AI resume check?', 'HireScop is designed for recruiters and hiring teams. Its AI resume check compares candidate profiles with job requirements. The AI resume screener does not offer assistance with writing/editing resumes (CVs).'],
  ['9. Do AI applicant screening tools make the final hiring decision?', 'No, AI applicant screening tools support candidate evaluation but do not make hiring decisions. HireScop provides scores and reports through its candidate screening software. Recruiters review results and decide whom to interview or hire.'],
  ['10. Which plan should I choose for AI resume screening online?', 'For AI resume screening online, choose Free to test HireScop, Starter for up to 100 profiles per month or Growth for up to 300 profiles. Contact HireScop for Enterprise requirements. As an AI resume screening platform and automated resume screening software using AI, HireScop offers plans based on screening volume. Start with AI resume screening free and upgrade as hiring needs grow. Use this AI resume screening tool to manage increasing recruitment needs.'],
];

const FAQS = FAQ_PAIRS.map(([q, a]) => ({ q, a }));

/* ------------------------------------------------------------------------------------------------------------------
   Design: a dedicated product-landing identity (not the homepage's grid-hero / card-grid rhythm).
   - Split hero with a live-looking ranked-candidates dashboard, then a framed product tour (the page's own video).
   - Editorial "what is it" with a resume-to-requirements illustration, a deep-violet connected workflow, a full candidate
     report dashboard, a bento feature grid, a two-column comparison, numbered benefits, a testimonial wall,
     a sticky-heading FAQ and a split closing panel.
   All sample candidates below are demo data (the same names as the page video), labelled as such.
   ------------------------------------------------------------------------------------------------------------------ */

const H2 = 'text-balance text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em] text-slate-950';
const SEC = 'relative scroll-mt-20 py-14 sm:py-20 [content-visibility:auto] [contain-intrinsic-size:auto_900px]';
const LEAD = 'text-pretty text-[16px] leading-[1.7] text-slate-700';
const ICON_TILE = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-violet-200 bg-white text-violet-600 shadow-[0_8px_18px_-10px_rgba(109,40,217,0.35)]';
const ICON_GLYPH = 'h-[22px] w-[22px]';
// Comparison cells: table columns from 640 px up; on phones each row becomes a stacked card and every cell carries its own label.
const BTN_GRAD = 'btn-3d btn-grad-3d inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl text-white text-[14px] font-semibold';
const BTN_TONES = {
  hero: { background: 'linear-gradient(135deg, #7656EE 0%, #5330D0 100%)', '--btn-rim': '#3A1FA3', '--btn-glow': 'rgba(83, 48, 208, 0.7)' },
  violet: { background: 'linear-gradient(135deg, #6D28D9 0%, #9333EA 100%)', '--btn-rim': '#4C1D95', '--btn-glow': 'rgba(124, 58, 237, 0.7)' },
};


/* Key words of a heading get the brand gradient; the heading text itself stays exactly as in the PDF. */
function Hl({ text, word, dark = false }) {
  const i = word ? text.indexOf(word) : -1;
  if (i < 0) return text;
  const tone = dark ? 'from-violet-300 via-fuchsia-300 to-sky-300' : 'from-indigo-600 via-violet-600 to-fuchsia-500';
  return (
    <>
      {text.slice(0, i)}
      <span className={`bg-gradient-to-r ${tone} bg-clip-text text-transparent`}>{word}</span>
      {text.slice(i + word.length)}
    </>
  );
}

function StartButton({ tone = 'hero' }) {
  return (
    <Link to="/register" className={BTN_GRAD} style={BTN_TONES[tone]}>
      Start for Free <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

/* ---------------------------------------------------------- 1. Hero ---------------------------------------------------------- */

function Hero() {
  return (
    <section className="relative overflow-clip">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_85%_10%,rgba(167,139,250,0.30),transparent_60%),radial-gradient(ellipse_50%_50%_at_0%_90%,rgba(125,211,252,0.22),transparent_60%),linear-gradient(180deg,#F3F0FF_0%,#FBFAFF_70%,#FFFFFF_100%)]" />
      <div aria-hidden className="pointer-events-none absolute -left-24 top-24 h-[360px] w-[360px] rotate-12 rounded-[64px] border border-violet-200/60 bg-white/40" />
      <div className={`${WRAP} relative grid grid-cols-[minmax(0,1fr)] items-center gap-12 pb-16 pt-12 sm:pt-16 lg:gap-14 lg:pb-24 lg:pt-20`}>
        <div className="mx-auto min-w-0 max-w-[860px] text-center">
          <div className="flex justify-center">
            <span className="inline-flex h-8 items-center gap-2 rounded-full border border-violet-200 bg-white px-3.5 text-[12px] font-semibold text-violet-700 shadow-sm"><Sparkles className="h-3.5 w-3.5" /> AI Resume Screening Software</span>
          </div>
          <h1 className="mt-6 text-balance text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em] text-slate-950">
            <Hl text="AI Resume Screening Software for Faster & Smarter Hiring" word="AI Resume Screening Software" />
          </h1>
          <p className={`mx-auto mt-6 max-w-[680px] ${LEAD}`}>
            HireScop’s AI resume screening software analyses and matches candidate profiles against job criteria. A match score (between 0-100) is provided for each candidate. Quickly recognise and select appropriate candidates for further interview stages after analysing key skills.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
            <StartButton />
          </div>
        </div>
        <div className="mx-auto w-full min-w-0 max-w-[980px]"><ToolVideo /></div>
      </div>
    </section>
  );
}

/* ---- Product tour: the page's own video (the poster is a real <img> so a failed video never leaves a blank player) ---- */
function ToolVideo() {
  const ref = useRef(null);
  const wrapRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  // The 3 MB video starts downloading only after the page has loaded, the visitor has interacted (or 8 s passed) AND the player is close to the screen, so it never competes
  // with the content the visitor sees first (on phones it sits far below the first screen and only starts when scrolled near).
  const [src, setSrc] = useState(null);
  useEffect(() => {
    // Starts on the first sign of a visitor (touch, scroll, mouse move, key) or, for an idle visitor, 8 s after load. Until then the poster
    // (a frame of the same video) is shown, so the page has no moving pixels while it is still loading.
    const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown'];
    let t, io, active = false, loaded = document.readyState === 'complete', near = typeof IntersectionObserver === 'undefined', idle;
    const maybe = () => { if (loaded && near && active && !t) t = setTimeout(() => setSrc(VIDEO_SRC), 150); };
    const wake = () => { active = true; EVENTS.forEach((e) => window.removeEventListener(e, wake)); clearTimeout(idle); maybe(); };
    EVENTS.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    const onLoad = () => { loaded = true; idle = setTimeout(wake, 8000); maybe(); };
    if (!loaded) window.addEventListener('load', onLoad, { once: true });
    if (!near && wrapRef.current) {
      io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { near = true; io.disconnect(); maybe(); }
      }, { rootMargin: '500px 0px' });
      io.observe(wrapRef.current);
    }
    if (loaded) idle = setTimeout(wake, 8000);
    return () => { clearTimeout(t); clearTimeout(idle); EVENTS.forEach((e) => window.removeEventListener(e, wake)); if (io) io.disconnect(); window.removeEventListener('load', onLoad); };
  }, []);
  useEffect(() => {
    const v = ref.current;
    if (src && v) v.play().catch(() => {});
  }, [src]);
  useEffect(() => {
    const v = ref.current;
    if (v && !v.paused && v.readyState >= 3) setPlaying(true);
  }, []);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); } else { v.pause(); }
  };
  return (
    <div className="relative" ref={wrapRef}>
      <div className="absolute inset-x-10 -bottom-8 h-24 rounded-[50%] bg-violet-400/30 blur-3xl" aria-hidden />
      <div className="relative rounded-[28px] border border-violet-200/80 bg-gradient-to-b from-white to-violet-50 p-2 shadow-[0_40px_90px_-34px_rgba(60,40,140,0.6)] sm:p-3">
        <div className="relative aspect-video overflow-hidden rounded-[20px] bg-[#170F3A]">
          <img
            src={VIDEO_POSTER}
            srcSet="/ai-resume-screening-poster-640.webp 640w, /ai-resume-screening-poster-800.webp 800w, /ai-resume-screening-poster-960.webp 960w, /ai-resume-screening-poster-1280.webp 1280w, /ai-resume-screening-poster.jpg 1920w"
            sizes="(min-width: 1024px) 1000px, 94vw"
            alt="HireScop AI resume screening in four steps: add your job requirements, upload candidate resumes, get AI match scores and shortlist with confidence"
            width="1280"
            height="720"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
          {/* Added only once `src` is set (after load), so the first client render matches the pre-rendered HTML, which never contains the video. */}
          {!failed && src && (
            <video
              ref={ref}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${playing ? 'opacity-100' : 'opacity-0'}`}
              src={src}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label="HireScop AI resume screening tool video"
              onPlaying={() => { setPlaying(true); setPaused(false); }}
              onTimeUpdate={() => { if (!playing && ref.current && !ref.current.paused) setPlaying(true); }}
              onPause={() => setPaused(true)}
              onError={() => { setFailed(true); setPlaying(false); }}
            />
          )}
          {playing && (
            <button
              type="button"
              onClick={toggle}
              aria-label={paused ? 'Play video' : 'Pause video'}
              className="absolute bottom-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-[#12121C]/70 text-white backdrop-blur transition hover:bg-[#12121C]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


/* ------------------------------------------------- 2. What is resume screening ------------------------------------------------- */
const WHAT_LEAD = 'Resume screening analyses applications for suitable candidates – those who possess the relevant skills, qualifications and experience. Recruiters can select appropriate applicants to progress to further stages of the recruitment process.';

function WhatIs() {
  const title = 'What Is Resume Screening?';
  return (
    <section className={`${SEC} bg-white`}>
      <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16`}>
        <div className="relative order-2 min-w-0 lg:order-1">
          <span aria-hidden className="absolute -inset-3 -z-10 rounded-[44px] bg-gradient-to-br from-violet-100 via-white to-sky-100" />
          <img
            src="/images/what-is-resume-screening.webp"
            width="1200"
            height="1000"
            loading="lazy"
            decoding="async"
            alt="Resume Screening"
            className="block h-auto w-full rounded-[36px] border border-violet-100 shadow-[0_40px_80px_-40px_rgba(60,40,140,0.55)]"
          />
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <h2 className={H2}><Hl text={title} word="Resume Screening" /></h2>
          <p className="mt-6 rounded-3xl bg-gradient-to-br from-violet-50 to-white p-6 text-pretty text-[16px] font-normal leading-[1.7] text-slate-800 ring-1 ring-violet-100">
            {WHAT_LEAD}
          </p>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            {KNOW.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_-30px_rgba(60,40,140,0.45)]">
                  <span className={ICON_TILE}><Icon className={ICON_GLYPH} strokeWidth={1.8} aria-hidden /></span>
                  <h3 className="mt-4 text-[18px] font-bold leading-snug tracking-tight text-slate-950">{k.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-slate-700">{k.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 3. Manual screening problems ------------------------------------------------- */
function Problems() {
  return (
    <section id="manual-screening" className={`${SEC} bg-[linear-gradient(180deg,#F6F4FF_0%,#EFEBFF_100%)]`}>
      <div className={WRAP}>
        <div className="mx-auto max-w-[820px] text-center">
          <h2 className={H2}><Hl text="Screening Resumes Manually Is Slowing Down Your Hiring" word="Manually" /></h2>
          <p className={`mx-auto mt-5 max-w-[700px] ${LEAD}`}>One job post can receive numerous applications – recruiters often open and scan every resume. This can result in qualified candidates being missed and inconsistent selection practice.</p>
        </div>
        <ol className="relative mt-16 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-12 md:grid-cols-3">
          {PAINS.map((p, i) => {
            return (
              <li key={p.title} className="relative flex flex-col items-center">
                <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-500 text-[26px] font-extrabold text-white shadow-[0_14px_28px_-10px_rgba(91,63,216,0.6)] ring-[6px] ring-[#F2EEFF]"><span className="sr-only">Problem </span>{i + 1}</span>
                <div className="-mt-7 w-full flex-1 rounded-3xl border border-violet-100 bg-white px-6 pb-7 pt-12 text-center shadow-[0_22px_44px_-30px_rgba(60,40,140,0.45)]">
                  <h3 className="text-[18px] font-bold leading-snug tracking-tight text-slate-950">{p.title}</h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-slate-700">{p.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-12 flex justify-center"><StartButton /></div>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 4. Four-step workflow (deep violet, connected) ------------------------------------------------- */
const STEP_ALTS = [
  'Add Your Job Requirements',
  'Upload Candidate Resumes',
  'Get AI Match Scores',
  'Shortlist With Confidence',
];

function StepPicture({ i }) {
  return (
    <img
      src={`/images/how-step-${i + 1}.webp`}
      width="1000"
      height="720"
      loading="lazy"
      decoding="async"
      alt={STEP_ALTS[i]}
      className="block h-auto w-full rounded-[26px] border border-indigo-100 bg-white shadow-[0_36px_70px_-36px_rgba(60,40,140,0.55)]"
    />
  );
}

/* Same pattern as the Home page: wide screens scroll the steps past on the left while one picture stays pinned on the right;
   small screens show each step as a card with its own picture. */
function HowItWorks() {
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
  useEffect(() => {
    if (!wide) return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.step)); }),
      { rootMargin: '-49% 0px -49% 0px' },
    );
    itemRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [wide]);
  const label = (i, on) => <span className={`block font-mono text-[15px] font-semibold uppercase tracking-[0.14em] transition-colors ${on ? 'text-indigo-600' : 'text-slate-500'}`}>Step 0{i + 1}</span>;
  const rule = <span className="mt-3 block h-0.5 w-full max-w-[220px] rounded-full bg-gradient-to-r from-indigo-500 to-blue-400" aria-hidden />;
  return (
    <section id="how-it-works" className="mx-auto w-[92%] max-w-[1280px] py-14 sm:py-20 xl:w-[82%] [content-visibility:auto] [contain-intrinsic-size:auto_1800px]">
      <div
        className="rounded-[32px] border border-indigo-100/80 px-3 pb-8 pt-8 sm:px-10 sm:pb-12 sm:pt-14"
        style={{ background: 'radial-gradient(rgba(107,71,230,0.13) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(180deg, #F4F1FF 0%, #F8F7FE 100%)' }}
      >
        <div className="text-center">
          <p className="inline-flex h-7 items-center gap-2 rounded-full border border-indigo-100 bg-white px-3 font-mono text-[12px] uppercase tracking-[0.14em] text-indigo-600 shadow-sm">
            <span className="relative flex h-1.5 w-1.5"><span className="absolute inset-0 animate-ping rounded-full bg-indigo-400" /><span className="relative h-1.5 w-1.5 rounded-full bg-indigo-500" /></span>
            How it works
          </p>
          <h2 className={`${H2} mt-3`}><Hl text="How Our AI Resume Screening Software Works" word="AI Resume Screening Software" /></h2>
          <p className={`mx-auto mt-4 max-w-[680px] ${LEAD}`}>
            HireScop is an AI resume screening platform that allows you to manage the initial stages of your recruitment process. You do not need technical skills to use it.
          </p>
        </div>
        {wide ? (
          <div className="mt-10 grid grid-cols-[minmax(0,4.5fr)_minmax(0,7.5fr)] gap-10 text-left xl:gap-16">
            <ol>
              {STEPS.map((st, i) => {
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
                    <h3 className="mt-1 text-[18px] font-bold leading-snug tracking-tight text-slate-950">{st.title}</h3>
                    <p className={`mt-3 text-[14.5px] leading-relaxed transition-colors duration-300 [&_strong]:font-bold [&_strong]:text-slate-950 ${on ? 'text-slate-800' : 'text-slate-500'}`}>{st.body}</p>
                    <span className={`transition-opacity duration-300 ${on ? 'opacity-100' : 'opacity-0'}`} aria-hidden>{rule}</span>
                  </li>
                );
              })}
            </ol>
            <div className="self-start" style={{ position: 'sticky', top: 'calc(50vh - 13rem)' }}>
              <div className="relative">
                {STEPS.map((st, i) => (
                  <div key={st.title} className={`transition-opacity duration-500 ${i === active ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0'}`} aria-hidden={i !== active}>
                    <StepPicture i={i} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <ol className="mt-8 flex flex-col gap-5 text-left">
            {STEPS.map((st, i) => (
              <li key={st.title} className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-[0_18px_40px_-22px_rgba(107,71,230,0.5)] sm:p-5" style={{ position: 'sticky', top: 88 + i * 10 }}>
                {label(i, true)}
                <h3 className="mt-0.5 text-[18px] font-bold leading-snug tracking-tight text-slate-950">{st.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-800 [&_strong]:font-bold [&_strong]:text-slate-950">{st.body}</p>
                {rule}
                <div className="mt-4"><StepPicture i={i} /></div>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-10 flex justify-center"><StartButton /></div>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 5. Candidate report: image left, list right (same layout as the Home page rows) ------------------------------------------------- */
function ReportSection() {
  const item = (r) => {
    const Icon = r.icon;
    return (
      <li key={r.title} className="flex items-start gap-3.5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-white text-violet-600 shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="text-[18px] font-bold leading-snug tracking-tight text-slate-900">{r.title}</h3>
          <p className="mt-1 text-[14.5px] leading-relaxed text-slate-700">{r.body}</p>
        </div>
      </li>
    );
  };
  return (
    <section className={`${SEC} bg-[linear-gradient(180deg,#F6F4FF_0%,#EFEBFF_100%)]`}>
      <div className={WRAP}>
        <div className="mx-auto max-w-[780px] text-center">
          <h2 className={H2}><Hl text="See What Our AI Resume Screener Tells You About Every Candidate" word="AI Resume Screener" /></h2>
          <p className={`mx-auto mt-5 max-w-[640px] ${LEAD}`}>A match score is not enough. HireScop shows candidate details behind every score to provide support for better hiring decisions.</p>
        </div>
        <img
          src="/images/ai-resume-screening-software.webp"
          alt="AI Resume Screening Software"
          width="1600"
          height="860"
          loading="lazy"
          decoding="async"
          className="mx-auto mt-12 h-auto w-full max-w-[860px] rounded-3xl border border-violet-100 shadow-[0_30px_60px_-34px_rgba(60,40,140,0.5)]"
        />
        <div className="mt-12 grid gap-x-16 gap-y-6 md:grid-cols-2">
          <ul className="space-y-6">{REPORT.slice(0, 3).map(item)}</ul>
          <ul className="space-y-6">{REPORT.slice(3).map(item)}</ul>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 6. Key features: bento ------------------------------------------------- */
function Features() {
  return (
    <section id="features" className={`${SEC} bg-[linear-gradient(180deg,#F6F4FF_0%,#EFEBFF_100%)]`}>
      <div className={WRAP}>
        <div className="mx-auto max-w-[780px] text-center">
          <h2 className={H2}><Hl text="Key Features of Our AI Resume Screening Software" word="AI Resume Screening Software" /></h2>
          <p className={`mx-auto mt-5 max-w-[640px] ${LEAD}`}>Our AI powered screening solution provides useful functionality to help you identify appropriate candidates quickly.</p>
        </div>
        <div className="relative mt-14">
          <span aria-hidden className="absolute bottom-6 left-1/2 top-6 hidden w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-violet-300 to-transparent md:block" />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-6 md:grid-cols-2 md:pb-12">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <li key={f.title} className={`relative ${i % 2 ? 'md:translate-y-12' : ''}`}>
                  <span aria-hidden className={`absolute top-8 hidden h-3 w-3 rounded-full border-2 border-white bg-violet-500 ring-4 ring-violet-200 md:block ${i % 2 ? '-left-[39px]' : '-right-[39px]'}`} />
                  <div className="group flex gap-5 rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_22px_44px_-30px_rgba(60,40,140,0.5)] transition-transform duration-300 hover:-translate-y-1 sm:p-7">
                    <span className={ICON_TILE}><Icon className={ICON_GLYPH} strokeWidth={1.8} aria-hidden /></span>
                    <div className="min-w-0">
                      <p aria-hidden className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-600">0{i + 1}</p>
                      <h3 className="mt-1 text-[18px] font-bold leading-snug tracking-tight text-slate-950">{f.title}</h3>
                      <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-700">{f.body}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 7. Manual vs AI ------------------------------------------------- */
function Compare() {
  const title = 'Difference between Manual Screening vs AI-Powered Resume Screening';
  return (
    <section id="compare" className={`${SEC} bg-[linear-gradient(180deg,#F6F4FF_0%,#EFEBFF_100%)]`}>
      <div className={WRAP}>
        <div className="mx-auto max-w-[820px] text-center">
          <h2 className={H2}><Hl text={title} word="Manual Screening vs AI-Powered Resume Screening" /></h2>
        </div>
        <div className="lp-card mx-auto mt-12 max-w-[1040px] overflow-hidden rounded-2xl border border-slate-400 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)]">
          <table className="lp-table w-full table-fixed text-left text-[12px] max-[359px]:text-[11.5px] sm:text-[14.5px]">
            <caption className="sr-only">{title}</caption>
            <colgroup><col className="max-sm:w-[35%] max-[359px]:w-[36%] sm:w-[36%] lg:w-[28%]" /><col className="max-sm:w-[32.5%] max-[359px]:w-[32%] sm:w-[32%] lg:w-[36%]" /><col className="max-sm:w-[32.5%] max-[359px]:w-[32%] sm:w-[32%] lg:w-[36%]" /></colgroup>
            <thead>
              <tr className="bg-slate-50 text-slate-900">
                <th scope="col" className="border-b-2 border-r border-b-slate-400 border-r-slate-300 px-2 max-[359px]:px-1 sm:px-5 py-3.5 sm:py-4 text-center text-[12px] sm:text-[14.5px] font-extrabold tracking-tight">
                  <span className="block bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-center text-[12px] max-sm:normal-case max-sm:tracking-normal sm:text-[13px] font-black uppercase tracking-[0.1em] text-transparent md:whitespace-nowrap">What you compare</span>
                </th>
                <th scope="col" className="border-b-2 border-slate-400 px-2 max-[359px]:px-1 sm:px-5 py-3.5 sm:py-4 text-center text-[12px] sm:text-[14.5px] font-extrabold tracking-tight">Manual screening</th>
                <th scope="col" className="border-b-2 border-indigo-500 bg-indigo-100/70 px-2 max-[359px]:px-1 sm:px-5 py-3.5 sm:py-4 text-center text-[12px] sm:text-[14.5px] font-extrabold tracking-tight text-indigo-700">AI-powered screening with HireScop</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {COMPARE.map(([k, m, a]) => (
                <tr key={k} className="align-top">
                  <th scope="row" className="break-words border-r border-slate-300 px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 text-left font-bold leading-snug text-slate-900">{k}</th>
                  <td className="break-words px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 leading-snug text-slate-700">{m}</td>
                  <td className="break-words px-2 max-[359px]:px-1 sm:px-5 py-2 sm:py-2.5 leading-snug bg-indigo-50/40 text-slate-800">{a}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Different() {
  const title = 'What Makes HireScop AI Resume Screening Software Different';
  return (
    <section className={`${SEC} bg-white`}>
      <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8`}>
        <div className="relative flex flex-col justify-center overflow-hidden rounded-[32px] bg-gradient-to-br from-indigo-700 via-violet-700 to-violet-600 p-8 text-white shadow-[0_34px_70px_-40px_rgba(91,63,216,0.85)] sm:p-12">
          <span aria-hidden className="pointer-events-none absolute -bottom-20 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <h2 className="relative text-balance text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em]">{title}</h2>
          <p className="relative mt-5 text-[16px] leading-[1.7] text-violet-100">Many tools stop at a score. HireScop is built to help you understand it and act on it.</p>
          <div className="relative mt-8 flex justify-center">
            <Link to="/register" className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-[15px] font-bold text-violet-700 shadow-[0_18px_34px_-16px_rgba(0,0,0,0.5)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Start for Free <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
        </div>
        <ul className="min-w-0 space-y-4">
          {DIFFERENT.map((d, i) => {
            const Icon = d.icon;
            return (
              <li key={d.title} className="group flex gap-5 rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_22px_44px_-32px_rgba(60,40,140,0.5)] transition-transform duration-300 hover:-translate-y-0.5 sm:p-7">
                <span className={ICON_TILE}><Icon className={ICON_GLYPH} strokeWidth={1.8} aria-hidden /></span>
                <div className="min-w-0">
                  <p aria-hidden className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-600">0{i + 1}</p>
                  <h3 className="mt-1 text-[18px] font-bold leading-snug tracking-tight text-slate-950">{d.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-slate-700">{d.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 9. Why recruiters choose HireScop: numbered editorial list ------------------------------------------------- */
function Why() {
  return (
    <section id="why" className={`${SEC} bg-[linear-gradient(180deg,#F6F4FF_0%,#EFEBFF_100%)]`}>
      <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className={H2}><Hl text="Why Recruiters Choose HireScop as Their Candidate Screening Software" word="HireScop" /></h2>
          <p className={`mt-5 ${LEAD}`}>AI applicant screening tools should save time while keeping hiring decisions with recruiters. HireScop supports faster screening, candidate evaluation and shortlisting.</p>
        </div>
        <ol className="min-w-0 space-y-4">
          {WHY.map((w, i) => {
            return (
              <li key={w.title} className="group flex gap-5 rounded-3xl border border-violet-100 bg-white p-5 shadow-[0_22px_44px_-32px_rgba(60,40,140,0.5)] transition-transform duration-300 hover:-translate-y-0.5 sm:p-6">
                <div className="flex shrink-0 flex-col items-center gap-3">
                  <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-[17px] font-extrabold text-white shadow-[0_14px_26px_-12px_rgba(91,63,216,0.7)]">{i + 1}</span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-[18px] font-bold leading-snug tracking-tight text-slate-950">{w.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-slate-700">{w.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
function Audiences() {
  return (
    <section className={`${SEC} bg-white`}>
      <div className={WRAP}>
        <div className="mx-auto max-w-[780px] text-center">
          <h2 className={H2}><Hl text="Automated CV Analysis for Recruiters and Hiring Teams" word="Automated CV Analysis" /></h2>
          <p className={`mx-auto mt-5 max-w-[640px] ${LEAD}`}>HireScop provides automated CV analysis for recruiters hiring for companies, clients or growing teams. Compare candidate profiles with job requirements and shortlist suitable applicants.</p>
        </div>
        <ul className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {AUDIENCES.map((a) => {
            const Icon = a.icon;
            return (
              <li key={a.title} className="rounded-3xl border border-violet-100 bg-[linear-gradient(180deg,#F6F4FF_0%,#fff_75%)] p-6 shadow-[0_22px_44px_-34px_rgba(60,40,140,0.5)] transition-transform duration-300 hover:-translate-y-1">
                <span className={ICON_TILE}><Icon className={ICON_GLYPH} strokeWidth={1.8} aria-hidden /></span>
                <h3 className="mt-5 text-[18px] font-bold leading-snug tracking-tight text-slate-950">{a.title}</h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-700">{a.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------- 10. Recruiter testimonials: a wall (all visible, no carousel) ------------------------------------------------- */
/* Reviews: the same continuously moving carousel the Home page uses (same component, this page's own reviews) */
const WALL_ITEMS = TESTIMONIALS.map((r) => {
  const [role, ...company] = r.role.split(', ');
  return { quote: r.quote, rating: r.stars, name: r.name, role, company: company.join(', ') };
});

/* Review dots: every dot gets a 44 x 44 px tap area (the small visible dot is unchanged). Seven 44 px dots plus both arrows need about
   430 px, so under 520 px the arrows sit side by side and the dots move to their own centred row below them (they wrap only if 7 x 44 px does not
   fit, which happens below about 340 px). Scoped to this page; the shared Reviews component is not changed. */
const WALL_DOTS = '[&_div:has(>[role=tablist])]:flex-wrap max-[519px]:[&_div:has(>[role=tablist])]:gap-3 [&_[role=tablist]]:flex-wrap [&_[role=tablist]]:justify-center max-[519px]:[&_[role=tablist]]:order-last max-[519px]:[&_[role=tablist]]:basis-full [&_[role=tablist]_button]:h-11 [&_[role=tablist]_button]:w-11';

function Wall() {
  return (
    <div className={`[content-visibility:auto] [contain-intrinsic-size:auto_750px] bg-[linear-gradient(180deg,#F6F4FF_0%,#EFEBFF_100%)] [&_h2]:text-[40px] [&_h2]:font-extrabold [&_h2]:leading-[1.08] [&_h2]:tracking-[-0.035em] [&_h2+p]:text-[16px] [&_h2+p]:leading-[1.7] ${WALL_DOTS}`}>
      <Reviews items={WALL_ITEMS} h2="Satisfied Recruiters With HireScop AI Resume Screening Software" body="Trusted by recruitment agencies, staffing agencies, and enterprise HR teams" />
    </div>
  );
}

/* ------------------------------------------------- 11. FAQ: sticky heading + accordion cards. Every question is an H3 and every answer
   stays in the page (indexable); it is only collapsed visually. ------------------------------------------------- */
/* Same accordion as the Home page (its Faq component), so the look, colours and behaviour match. Only the text sizes are pinned so they
   stay the same on every screen. */
function FaqSection() {
  return (
    <div className="[content-visibility:auto] [contain-intrinsic-size:auto_900px] bg-white pb-14 sm:pb-20 [&_h2]:text-[40px] [&_h2]:font-extrabold [&_h2]:leading-[1.08] [&_h2]:tracking-[-0.035em] [&_h3_button]:text-[18px] [&_h3_button]:font-bold [&_h3_button]:leading-snug [&_h3_button]:tracking-tight [&_[role=region]_p]:text-[14.5px] [&_[role=region]_p]:leading-relaxed">
      <Faq items={FAQS} heading="Frequently Asked Questions About AI Resume Screening Software" id="faq" />
    </div>
  );
}

/* ------------------------------------------------- 12. Final CTA: split panel ------------------------------------------------- */
function FinalBand() {
  return (
    <section className="relative -mb-10 bg-white pb-12 pt-6 [content-visibility:auto] [contain-intrinsic-size:auto_700px]">
      <div className={WRAP}>
        <div className="relative overflow-hidden rounded-[36px] bg-[#17103D] px-6 py-12 text-white sm:px-12 sm:py-16">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_100%_0%,rgba(139,92,246,0.55),transparent_60%),radial-gradient(ellipse_50%_60%_at_0%_100%,rgba(56,189,248,0.28),transparent_60%)]" />
          <div className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-10">
            <div className="mx-auto min-w-0 max-w-[760px] text-center">
              <h2 className="text-balance text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em]"><Hl text="Start Smart Hiring with HireScop" word="Smart Hiring" dark /></h2>
              <p className="mt-5 text-pretty text-[16px] leading-[1.7] text-violet-100/90">
                Use HireScop’s AI technology to analyse a candidate’s credentials. Discover your strongest candidates without doing it manually. HireScop can generate an individual match score for each candidate and help you build a smarter shortlist in minutes.
              </p>
              <div className="mt-8"><Link to="/register" className="btn-3d btn-light-3d inline-flex h-12 items-center gap-2 rounded-xl bg-white px-7 text-[14px] font-semibold text-indigo-900">Start for Free <ArrowRight className="h-4 w-4" /></Link></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const SHARE_IMAGE = { url: 'https://hirescop.com/images/ai-resume-screening-software.webp', type: 'image/webp', width: '1600', height: '860', alt: 'AI Resume Screening Software' };

/* Structured data (JSON-LD), same approach as the Pricing page: the site-wide Organization / WebSite / SoftwareApplication block from
   index.html stays in the <head>, and this page adds Product, BreadcrumbList and FAQPage. The FAQ is built from the same list the visible
   FAQ renders, so every question and answer matches the page word for word. */
const SITE = 'https://hirescop.com';
const PAGE_URL = `${SITE}${PATH}`;
const offer = (name, description, price) => ({
  '@type': 'Offer', name, description, price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: `${SITE}/pricing`,
});
const PRODUCT_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: 'HireScop AI Resume Screening Software',
  description: META_DESCRIPTION,
  url: PAGE_URL,
  image: SHARE_IMAGE.url,
  brand: { '@type': 'Brand', name: 'HireScop' },
  offers: [
    offer('Free', '10 profile screenings per month. Candidate Report, Executive Summary and Candidate Strengths. No card needed.', '0'),
    offer('Starter', '100 profile screenings per month. Extra profiles at ₹15 each.', '699'),
    offer('Growth', '300 profile screenings per month. 100-Point Evaluation included. Extra profiles at ₹10 each.', '1599'),
    offer('Enterprise', '1,000+ profile screenings per month. Starting price. Cost per profile falls as volume grows.', '6000'),
  ],
};
const BREADCRUMB_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
    { '@type': 'ListItem', position: 2, name: 'AI Resume Screening Software', item: PAGE_URL },
  ],
};
const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ_PAIRS.map(([q, a]) => ({
    '@type': 'Question',
    name: q.replace(/^\d+\.\s*/, ''),
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
};

// One JSON-LD block, indented so it is easy to read in DevTools, with an HTML comment above it saying which schema it is.
function JsonLd({ schema }) {
  const label = schema['@type'];
  const addLabel = useCallback(
    (el) => {
      if (!el || !el.parentNode) return;
      const prev = el.previousSibling;
      if (prev && prev.nodeType === 8) return;
      el.parentNode.insertBefore(document.createComment(` Structured data (${label}) `), el);
    },
    [label],
  );
  return <script ref={addLabel} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema, null, 2) }} />;
}

export default function AiResumeScreeningSoftware() {
  useDocumentMeta({ title: ROUTE_TITLES[PATH], description: META_DESCRIPTION, path: PATH, image: SHARE_IMAGE });
  useWithoutHeadTags('meta[name="keywords"]');
  return (
    <div className="min-w-0 max-w-full overflow-x-clip bg-white">
      {[PRODUCT_JSON_LD, BREADCRUMB_JSON_LD, FAQ_JSON_LD].map((schema) => (
        <JsonLd key={schema['@type']} schema={schema} />
      ))}
      <Hero />
      <WhatIs />
      <Problems />
      <HowItWorks />
      <ReportSection />
      <Features />
      <Compare />
      <Different />
      <Why />
      <Audiences />
      <Wall />
      <FaqSection />
      <FinalBand />
    </div>
  );
}
