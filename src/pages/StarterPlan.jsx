import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTE_TITLES } from '../config/routeTitles';
import useDocumentMeta from '../hooks/useDocumentMeta';
import { PageHero, WRAP } from './company/ui';
import { DurationCard } from './Pricing';
import { DURATION } from './pricing/content';
import PlanSelect from './pricing/PlanSelect';

const SEO = {
  title: ROUTE_TITLES['/pricing/starter'],
  description: 'Choose Starter or Growth and pick 3, 6 or 12 months. Save up to 20% on longer plans.',
};

export default function StarterPlan() {
  useDocumentMeta(SEO);
  const [params] = useSearchParams();
  const initial = DURATION.plans.some((p) => p.id === params.get('plan')) ? params.get('plan') : 'starter';
  const [planId, setPlanId] = useState(initial);
  // The chosen Plan Duration (?duration= when coming back from sign-up) stays selected when switching Starter <-> Growth.
  const [durationId, setDurationId] = useState(params.get('duration'));
  const plan = DURATION.plans.find((p) => p.id === planId);

  // Switching plans remounts the card (so each plan starts fresh), which would drop keyboard focus: put it back.
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    document.querySelector('button[aria-label="Choose plan"]')?.focus();
  }, [planId]);
  const changePlan = (id) => {
    if (id !== planId) refocus.current = true;
    setPlanId(id);
  };
  const picker = <PlanSelect plans={DURATION.plans} value={planId} onChange={changePlan} />;

  return (
    <div className="min-w-0 max-w-full overflow-x-clip pb-12">
      <PageHero tag="Plans" title={DURATION.h2} accent="Save More" body={DURATION.body} />
      <section className={`${WRAP} mt-10`}>
        <div className="mx-auto max-w-[490px]">
          <DurationCard key={plan.id} plan={plan} action={picker} initialDuration={durationId} onDurationChange={setDurationId} />
        </div>
        <p className="mx-auto mt-6 max-w-[760px] text-center text-[12px] leading-relaxed text-slate-700" aria-live="polite">
          ₹{plan.extraProfile} each for Extra profiles after your limit is over for {plan.name}
        </p>
        <p className="mt-4 text-center text-[13px]">
          <Link to="/pricing" className="font-semibold text-indigo-600 hover:underline">← Back to all plans</Link>
        </p>
      </section>
    </div>
  );
}
