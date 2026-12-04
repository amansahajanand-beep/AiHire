import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useDocumentMeta from '../hooks/useDocumentMeta';
import { PageHero, WRAP } from './company/ui';
import { DurationCard } from './Pricing';
import { DURATION } from './pricing/content';

const SEO = {
  title: 'HireScop Starter & Growth Plans: Pay for Longer, Save More',
  description: 'Choose Starter or Growth and pick 3, 6 or 12 months. Save up to 20% on longer plans.',
};

export default function StarterPlan() {
  useDocumentMeta(SEO);
  const [params] = useSearchParams();
  const initial = DURATION.plans.some((p) => p.id === params.get('plan')) ? params.get('plan') : 'starter';
  const [planId, setPlanId] = useState(initial);
  const plan = DURATION.plans.find((p) => p.id === planId);
  const { note } = DURATION;

  const picker = (
    <select
      aria-label="Choose plan"
      value={planId}
      onChange={(e) => setPlanId(e.target.value)}
      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
    >
      {DURATION.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );

  return (
    <div className="min-w-0 max-w-full overflow-x-clip pb-12">
      <PageHero tag="Plans" title={DURATION.h2} accent="Save More" body={DURATION.body} />
      <section className={`${WRAP} mt-10`}>
        <div className="mx-auto max-w-[490px]">
          <DurationCard key={plan.id} plan={plan} action={picker} />
        </div>
        <p className="mx-auto mt-6 max-w-[760px] text-center text-[12px] leading-relaxed text-slate-700">
          {note.before}
          <span className="rounded border border-dashed border-amber-300 bg-amber-50 px-1 py-0.5 font-semibold text-amber-700">{note.placeholder}</span>
          {note.after}
        </p>
        <p className="mt-4 text-center text-[13px]">
          <Link to="/pricing" className="font-semibold text-indigo-600 hover:underline">← Back to all plans</Link>
        </p>
      </section>
    </div>
  );
}
