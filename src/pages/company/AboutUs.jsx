import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Compass, FileSearch, Files, Hand, Layers, Target, UserCheck, Zap } from 'lucide-react';
import { ROUTE_TITLES } from '../../config/routeTitles';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import { CARD, CtaBand, H2, PRIMARY_BG, PRIMARY_BTN, PageHero, WRAP } from './ui';

const DOES = [
  { icon: FileSearch, title: 'Reads every resume', body: 'HireScop analyzes each candidate’s qualifications, experience and skills against the role you are hiring for.' },
  { icon: Target, title: 'Scores every match', body: 'Each candidate receives a compatibility score from 0 to 100 that shows how closely they fit your job requirements.' },
  { icon: BarChart3, title: 'Ranks your shortlist', body: 'Candidates are placed in order of their scores, so the strongest matches are the first ones you review.' },
  { icon: UserCheck, title: 'Leaves the decision to you', body: 'HireScop provides the analysis. Your team decides who moves forward.' },
];

const STEPS = [
  { icon: Files, title: 'Add the role and the resumes', body: 'Describe your ideal candidate and upload the resumes you want to screen.' },
  { icon: FileSearch, title: 'AI analyzes each profile', body: 'Skills, experience and qualifications are assessed against your requirements.' },
  { icon: BarChart3, title: 'Review a ranked list', body: 'Scores and rankings show who to look at first and why.' },
];

const BENEFITS = [
  { icon: Zap, title: 'Faster screening', body: 'Spend less time on routine resume review and more time talking to good candidates.' },
  { icon: Layers, title: 'One place for the work', body: 'Summarize candidates, refine roles and prepare interview questions on a single platform.' },
  { icon: Compass, title: 'Consistent comparison', body: 'Every candidate is measured against the same job requirements.' },
  { icon: Hand, title: 'Recruiters stay in control', body: 'AI supports the process; people make every hiring decision.' },
];

function Card({ icon: Icon, title, body }) {
  return (
    <div className={`${CARD} lp-card p-5`}>
      <span className="lp-icon w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
        <Icon className="w-5 h-5" aria-hidden />
      </span>
      <h3 className="mt-4 text-[14.5px] font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-slate-800">{body}</p>
    </div>
  );
}

export default function AboutUs() {
  useDocumentMeta({
    title: ROUTE_TITLES['/about-us'],
    description:
      'Meet HireScop, the AI recruitment software that scores and ranks candidates 0 to 100. Learn our mission and how recruiters stay in control of hiring.',
    path: '/about-us',
  });
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  return (
    <div className="min-w-0 max-w-full pb-4 overflow-x-clip">
      <PageHero
        tag="About HireScop"
        title="AI Recruitment Software Built to Help You Hire With Confidence"
        accent="Hire With Confidence"
        body="HireScop helps recruiters and hiring teams understand their candidates faster, with clear scores and a ranked shortlist, while people stay in charge of every decision."
      >
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/register" className={PRIMARY_BTN} style={PRIMARY_BG}>
            Start For Free <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </PageHero>

      {/* company introduction */}
      <section className={`${WRAP} mt-12 sm:mt-16`}>
        <div className="grid md:grid-cols-2 gap-8 md:gap-14 items-center">
          <div>
            <h2 className={H2}>Who We Are</h2>
            <p className="mt-5 text-[15px] leading-relaxed text-slate-800">
              HireScop is an AI recruitment software. Finding the right person among hundreds of applications is slow and
              difficult, so we built a platform that reads applicants, highlights their key skills and assesses how well they
              suit a particular role.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-800">
              The goal is simple: make AI-powered talent acquisition easier to use, without taking the hiring decision away
              from the people responsible for it.
            </p>
          </div>
          <div className={`${CARD} p-6 sm:p-7`}>
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-indigo-700">At a glance</p>
            <dl className="mt-4 divide-y divide-slate-100">
              {[
                ['What it is', 'AI recruitment software'],
                ['What it measures', 'Candidate fit for a role, scored 0–100'],
                ['What you get', 'A ranked list of candidates'],
                ['Who decides', 'Your recruiters, always'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-[12px] text-slate-700">{k}</dt>
                  <dd className="text-[13px] font-semibold text-slate-900 text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* what hirescop does */}
      <section className={`${WRAP} mt-12 sm:mt-16`}>
        <h2 className={`${H2} text-center`}>What HireScop Does</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DOES.map((d) => <Card key={d.title} {...d} />)}
        </div>
      </section>

      {/* mission and vision */}
      <section className={`${WRAP} mt-12 sm:mt-16`}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className={`${CARD} p-6 sm:p-8`}>
            <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-indigo-700">Our mission</span>
            <h2 className="mt-3 text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] leading-tight text-slate-900">
              Make recruitment clearer and less time-consuming
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-800">
              To help businesses find the right talent faster through AI-powered recruitment, while building solutions that
              streamline the entire hiring journey — from screening and interviews to selection and onboarding — reducing manual
              effort and improving productivity at every step.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-800">
              To give recruiters a reliable way to assess candidates against a role, so routine screening takes less time and
              more attention goes to the people who are genuinely suitable.
            </p>
          </div>
          <div className={`${CARD} p-6 sm:p-8`} style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #F7F5FE 100%)' }}>
            <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-indigo-700">Our vision</span>
            <h2 className="mt-3 text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] leading-tight text-slate-900">
              AI that supports people, not replaces them
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-800">
              To create an AI-powered HR ecosystem where technology handles repetitive tasks, people make better decisions and
              businesses build stronger teams.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-800">
              A future where hiring teams use AI to understand candidates better and decide more consistently, while keeping
              human judgment at the center of every hiring decision.
            </p>
          </div>
        </div>
      </section>

      {/* how it simplifies recruitment */}
      <section className={`${WRAP} mt-12 sm:mt-16`}>
        <h2 className={`${H2} text-center max-w-[700px] mx-auto`}>How HireScop Simplifies AI-Powered Recruitment</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className={`${CARD} lp-card p-5`}>
              <div className="flex items-center justify-between">
                <span className="lp-icon w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                  <s.icon className="w-5 h-5" aria-hidden />
                </span>
                <span className="font-mono text-[12px] tracking-[0.18em] text-indigo-600">STEP 0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-[14.5px] font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-800">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* benefits */}
      <section className={`${WRAP} mt-12 sm:mt-16`}>
        <h2 className={`${H2} text-center`}>Key Platform Benefits</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => <Card key={b.title} {...b} />)}
        </div>
      </section>

      <CtaBand
        title="Explore HireScop for Your Hiring"
        body="See how AI-powered candidate scoring and ranking can fit into your recruitment process."
        primary={{ label: 'Start For Free', to: '/register' }}
        secondary={{ label: 'Talk to Us', to: '/contact-us' }}
      />
    </div>
  );
}
