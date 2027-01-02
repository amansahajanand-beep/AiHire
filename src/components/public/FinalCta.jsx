import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/** The closing "start now" section of the home page, also used at the end of other pages. `className`: its width and the space above it. */
export default function FinalCta({ className = 'w-[92%] xl:w-[72%] max-w-[1120px] mt-14 sm:mt-20' }) {
  return (
    <section className={`mx-auto ${className}`}>
      <div
        className="relative overflow-hidden rounded-[28px] px-6 py-14 text-center text-white"
        style={{
          background:
            'radial-gradient(ellipse 420px 200px at 50% 0, rgba(129,104,238,0.55), transparent 70%), radial-gradient(ellipse 260px 160px at 100% 100%, rgba(59,91,219,0.45), transparent 70%), #170F3A',
        }}
      >
        <h2 className="text-[30px] sm:text-[40px] font-bold tracking-[-0.03em] leading-tight">
          Start <span className="bg-gradient-to-r from-violet-500 via-indigo-500 to-blue-500 bg-clip-text text-transparent">Smart Hiring</span> with HireScop
        </h2>
        <p className="mx-auto mt-4 max-w-[560px] text-[13px] leading-relaxed text-indigo-200">
          Use HireScop’s AI technology to analyze a candidate’s credentials. Discover your strongest candidates without doing it manually. HireScop can generate an individual match score for each candidate and help you build a smarter shortlist in minutes.
        </p>
        <div className="mt-7 flex justify-center">
          <Link to="/register" className="btn-3d btn-light-3d inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-white text-[13px] font-semibold text-indigo-900">
            Start For Free <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
