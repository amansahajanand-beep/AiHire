import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { hasValidSession, setPostAuthTarget } from '../api/postAuthTarget';
import { ArrowRight, Check, ChevronDown, Crown, Gem, Rocket, Star, TrendingUp, UsersRound, X } from 'lucide-react';
import useDocumentMeta from '../hooks/useDocumentMeta';
import { formatPlanDate, isoDate, planEndDate } from '../utils/planDuration';
import { CARD, PRIMARY_BG, PRIMARY_BTN, PageHero } from './company/ui';
import { Faq, FinalCta, Reviews } from './Landing';
import {
  ADVANCED,
  CORE_FEATURES,
  CORE_FEATURE_DETAILS,
  DURATION,
  PLANS,
  PRICING_FAQS,
  PRICING_HERO,
  PRICING_SEO,
} from './pricing/content';

/**
 * Smooth-scroll to a card by id, leaving room for the sticky header, then flash a ring around it so the
 * destination is obvious even when it is already on screen (desktop shows all four plans in one row).
 */
function goToCard(event, id) {
  const el = document.getElementById(id);
  if (!el) return; // no target: let the link behave as a normal #hash link
  event.preventDefault();
  const header = document.querySelector('header');
  const offset = (header ? header.getBoundingClientRect().height : 0) + 16;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: Math.max(0, window.scrollY + el.getBoundingClientRect().top - offset), behavior: reduce ? 'auto' : 'smooth' });
  el.classList.add('ring-4', 'ring-indigo-300');
  window.setTimeout(() => el.classList.remove('ring-4', 'ring-indigo-300'), 1800);
}

/**
 * Get Started gate for paid plans. Signed-in visitors continue to `to`; signed-out visitors are sent to /register and
 * come back to `returnTo` (the plan travels in its ?plan= query) once they sign up or sign in.
 */
export function useGetStarted() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const getStarted = async (event, { to, returnTo }) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (await hasValidSession()) {
        navigate(to);
      } else {
        setPostAuthTarget(returnTo);
        navigate('/register');
      }
    } finally {
      setBusy(false);
    }
  };
  return getStarted;
}

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
// Icon tile shown before each plan name.
const PLAN_ICONS = { free: Rocket, starter: Star, growth: Crown, enterprise: Gem };
const PREMIUM_BADGE ='rounded-full bg-indigo-700 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white';

/* ----------------------------------------------------------- plan cards */

function Mark({ on }) {
  return on ? (
    <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-indigo-400 text-indigo-600" aria-label="Included">
      <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
    </span>
  ) : (
    <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-rose-400 text-rose-500" aria-label="Not included">
      <X className="h-3 w-3" strokeWidth={3} aria-hidden />
    </span>
  );
}

function DetailValue({ value }) {
  if (value === true) return <Check className="h-4 w-4 text-emerald-700" strokeWidth={3} aria-label="Included" />;
  if (value === null) return <span aria-label="Not available">—</span>;
  return value;
}

// Controlled row: the parent keeps which row is open, so opening one closes the others in its group.
function CoreFeature({ id, label, included, items, open, onToggle }) {
  if (!items.length) {
    return (
      <li className="flex items-center gap-2.5 py-2.5 text-[13px] font-semibold text-slate-900">
        <Mark on={included} /> <span className="flex-1">{label}</span>
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full items-center gap-2.5 py-2.5 text-left text-[13px] font-semibold text-slate-900 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        <Mark on={included} />
        <span className="flex-1">{label}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <ul id={id} hidden={!open} className="mb-3 ml-[28px] list-disc space-y-1.5 pl-4 text-[12.5px] font-medium leading-snug text-slate-700 marker:text-indigo-400">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </li>
  );
}

function PlanCard({ plan }) {
  const PlanIcon = PLAN_ICONS[plan.id];
  const getStarted = useGetStarted();
  const [coreOpen, setCoreOpen] = useState(null);
  const [advOpen, setAdvOpen] = useState(null);
  // Every plan lists the last three add-on features; 100-Point Evaluation is shown under Core features.
  const advancedItems = ADVANCED.items.slice(1);
  const advancedDetails = ADVANCED.details.slice(1);
  return (
    <article
      id={`plan-${plan.id}`}
      className={`lp-card relative flex min-w-0 scroll-mt-24 flex-col rounded-2xl bg-white p-5 sm:p-6 ${
        plan.popular
          ? 'border-2 border-indigo-600 shadow-[0_22px_48px_-16px_rgba(79,70,229,0.6),0_0_0_4px_rgba(99,102,241,0.10)] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_28px_56px_-16px_rgba(79,70,229,0.7),0_0_0_5px_rgba(99,102,241,0.16)] motion-reduce:transition-none motion-reduce:hover:translate-y-0'
          : 'border border-slate-200/80 shadow-[0_1px_2px_rgba(18,18,28,0.04)]'
      }`}
    >
      {plan.popular && (
        <span
          className="absolute -top-[18px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-5 py-1.5 text-[14px] font-extrabold tracking-wide text-white shadow-[0_8px_20px_-6px_rgba(107,71,230,0.7)] ring-2 ring-white"
          style={PRIMARY_BG}
        >
          Most Popular
        </span>
      )}

      <div className="flex items-center gap-2.5">
        {PlanIcon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100" aria-hidden>
            <PlanIcon className="h-[18px] w-[18px]" strokeWidth={2} />
          </span>
        )}
        <p className="text-[20px] font-bold tracking-[-0.01em] text-indigo-600">{plan.name}</p>
      </div>
      <p className="mt-2 flex sm:min-h-[3.6rem] flex-wrap content-start items-baseline gap-x-1.5 text-slate-900">
        {plan.priceLead && <span className="text-[13px] text-slate-700">{plan.priceLead}</span>}
        <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em]">{plan.price}</span>
        {plan.per && <span className="text-[12.5px] text-slate-700">{plan.per}</span>}
      </p>
      <p className="mt-2 sm:min-h-[2.5em] text-[12.5px] leading-snug text-slate-700">{plan.tagline}</p>

      {plan.cta.scrollTo ? (
        // Starter / Growth: take the visitor to that plan's "Pay for Longer, Save More" card.
        <a
          href={`#${plan.cta.scrollTo}`}
          onClick={(e) => goToCard(e, plan.cta.scrollTo)}
          className={`${PRIMARY_BTN} mt-4 w-full`}
          style={PRIMARY_BG}
        >
          {plan.cta.label}
        </a>
      ) : (
        <Link
          to={plan.cta.to}
          onClick={plan.cta.requiresAuth ? (e) => getStarted(e, { to: plan.cta.continueTo || plan.cta.to, returnTo: `/pricing?plan=${plan.id}` }) : undefined}
          className={`${PRIMARY_BTN} mt-4 w-full`}
          style={PRIMARY_BG}
        >
          {plan.cta.label}
        </Link>
      )}

      <p className="mt-6 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-slate-700">Core features</p>
      <ul className="mt-2 divide-y divide-slate-100">
        {CORE_FEATURES.map((label, i) => (
          <CoreFeature
            key={label}
            id={`core-${plan.id}-${i}`} label={label} included={plan.core[i]} items={CORE_FEATURE_DETAILS[i]}
            open={coreOpen === i}
            onToggle={() => setCoreOpen((cur) => (cur === i ? null : i))}
          />
        ))}
      </ul>

      <p className="mt-6 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-slate-700">Plan details</p>
      <dl className="mt-2 divide-y divide-slate-100 text-[12px]">
        {plan.details.map(([label, value]) => (
          <div key={label} className={`flex items-start justify-between gap-2 py-2 ${label === 'Integrations' ? 'xl:min-h-[53px]' : ''}`}>
            <dt className="text-slate-700">{label}</dt>
            <dd className="flex min-h-[1.25em] items-center justify-end text-right font-bold text-slate-900">
              <DetailValue value={value} />
            </dd>
          </div>
        ))}
        {plan.comingSoon && (
          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-slate-700">{plan.comingSoon}</dt>
            <dd className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">Coming Soon</dd>
          </div>
        )}
      </dl>

      <div className="mt-auto pt-5">
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[14px] font-bold leading-tight text-indigo-700">{ADVANCED.title}</p>
            <span className={PREMIUM_BADGE}>{ADVANCED.badge}</span>
          </div>
          {plan.advanced.price && (
            <p className="mt-1 text-[12px] text-slate-700">
              {plan.advanced.price.split(/(₹[0-9,]+)/).map((part, i) => (/^₹/.test(part) ? <strong key={i} className="font-extrabold text-slate-900">{part}</strong> : part))}
            </p>
          )}
          <ul className="mt-2">
            {advancedItems.map((label, i) => (
              <CoreFeature
                key={label}
                id={`adv-${plan.id}-${i}`}
                label={label}
                included={plan.advanced.items[i]}
                items={advancedDetails[i]}
                open={advOpen === i}
                onToggle={() => setAdvOpen((cur) => (cur === i ? null : i))}
              />
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

function PlanCards() {
  return (
    <section aria-label="HireScop plans" className="mx-auto mt-12 w-[92%] max-w-[1240px] sm:mt-14">
      <div className="grid items-stretch gap-5 pt-6 sm:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
      </div>
    </section>
  );
}

/* ------------------------------------------------------ duration + add-on */

// Totals follow the pricing design: price = monthly x months, discount rounded to the rupee, per-month rounded.
// A duration option is either `{ months }` or `{ days }` (28 Days); the 28-day option is priced as one month.
function quote(plan, option, withAdvanced) {
  const months = option.months ?? 1;
  const original = plan.monthly * months;
  const discount = Math.round((original * option.discount) / 100);
  const total = original - discount;
  const addOn = withAdvanced ? plan.addOn : 0;
  return {
    original,
    discount,
    total,
    perMonth: Math.round(total / months),
    profiles: plan.profiles * months,
    addOn,
    payable: total + addOn,
  };
}

function DurationOption({ plan, option, selected, onSelect }) {
  const q = quote(plan, option, false);
  const id = `${plan.id}-${option.id}`;
  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-indigo-300 ${
        selected ? 'border-2 border-indigo-500 bg-indigo-50/70' : 'border-slate-200 bg-white hover:border-indigo-300'
      }`}
    >
      <input
        id={id}
        type="radio"
        name={`${plan.id}-duration`}
        checked={selected}
        onChange={onSelect}
        className="mt-1 h-4 w-4 shrink-0 accent-indigo-600"
      />
      <span className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[15px] font-semibold text-slate-900">{option.label}</span>
            {option.discount > 0 && (
              <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">Save {option.discount}%</span>
            )}
            {option.best && <span className="rounded-md bg-emerald-700 px-1.5 py-0.5 text-[11px] font-bold text-white">Best value</span>}
          </span>
          <span className="mt-0.5 block text-[12.5px] text-slate-700"><strong className="font-bold">{q.profiles.toLocaleString('en-IN')}</strong> Profiles</span>
          {q.discount > 0 && (
            <span className="mt-1.5 inline-block rounded-md bg-emerald-100 px-2 py-0.5 text-[12px] font-bold text-emerald-800">You Save {inr(q.discount)}</span>
          )}
        </span>
        <span className="ml-auto text-right">
          {q.discount > 0 && <span className="block text-[12px] text-slate-600 line-through">{inr(q.original)}</span>}
          <span className="block text-[20px] font-extrabold leading-tight text-slate-900">{inr(q.total)}</span>
          {q.discount > 0 && <span className="block text-[12px] font-bold text-emerald-800">Only {inr(q.perMonth)} / month</span>}
        </span>
      </span>
    </label>
  );
}

// Outline icon shown before the plan title on the duration card (Starter and Growth).
const DURATION_ICONS = { starter: UsersRound, growth: TrendingUp };

export function DurationCard({ plan, action, initialDuration, onDurationChange }) {
  const [durationId, setDurationId] = useState(
    DURATION.options.some((o) => o.id === initialDuration) ? initialDuration : DURATION.defaultOption,
  );
  const [advanced, setAdvanced] = useState(false);
  const option = DURATION.options.find((o) => o.id === durationId);
  const chooseDuration = (id) => {
    setDurationId(id);
    onDurationChange?.(id);
  };
  // The plan starts when it is activated, so the base is the current date, not a fixed one. It is read on every render,
  // so the end date follows the selected duration immediately.
  const startsOn = new Date();
  const endsOn = planEndDate(startsOn, option);
  const q = quote(plan, option, advanced);
  const advancedId = `${plan.id}-advanced`;
  const advancedItems = ADVANCED.items.slice(1);
  const DurationIcon = DURATION_ICONS[plan.id];

  return (
    <article id={`duration-${plan.id}`} className={`${CARD} flex min-w-0 scroll-mt-24 flex-col p-5 sm:p-7`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[24px] font-bold tracking-[-0.02em] text-indigo-600">
          {DurationIcon && <DurationIcon className="h-[22px] w-[22px] shrink-0" strokeWidth={2} aria-hidden="true" />}
          {plan.name}
        </h3>
        {action}
      </div>
      <p className="mt-0.5 text-[13px] text-slate-700">
        <strong className="font-bold text-slate-900">{inr(plan.monthly)}</strong> / month ·{' '}
        <strong className="font-bold text-slate-900">{plan.profiles}</strong> Profiles / month
      </p>

      <fieldset className="mt-6 min-w-0">
        <legend className="text-[16px] font-bold text-slate-900">{DURATION.legend}</legend>
        <div className="mt-3 space-y-3">
          {DURATION.options.map((o) => (
            <DurationOption key={o.id} plan={plan} option={o} selected={durationId === o.id} onSelect={() => chooseDuration(o.id)} />
          ))}
        </div>
      </fieldset>

      <label
        htmlFor={advancedId}
        className={`mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-indigo-300 ${
          advanced ? 'border-indigo-400 bg-indigo-50' : 'border-indigo-100 bg-indigo-50/60 hover:border-indigo-300'
        }`}
      >
        <input id={advancedId} type="checkbox" checked={advanced} onChange={(e) => setAdvanced(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-indigo-600" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-bold text-indigo-700">Add {ADVANCED.title}</span>
            <span className={PREMIUM_BADGE}>{ADVANCED.badge}</span>
          </span>
          <span className="mt-1 block text-[12.5px] text-slate-700">
            +<strong className="font-bold text-slate-900">{inr(plan.addOn)}</strong> for 1 month. Renew whenever you need it.
          </span>
          <span className="mt-2.5 block space-y-1.5">
            {advancedItems.map((label) => (
              <span key={label} className="flex items-center gap-2.5 text-[12.5px] font-semibold text-slate-900">
                <Mark on /> {label}
              </span>
            ))}
          </span>
        </span>
      </label>

      <div className="mt-6 border-t border-slate-200 pt-4" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3 text-[13px] text-slate-800">
          <span>{plan.name} · {option.months} months</span>
          <span>{inr(q.original)}</span>
        </div>
        <dl className="mt-2 space-y-1 text-[13px] text-slate-800">
          <div className="flex items-baseline justify-between gap-3">
            <dt>Selected Plan</dt>
            <dd className="font-bold text-slate-900">{plan.name}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>Plan Duration</dt>
            <dd className="font-bold text-slate-900">{option.label}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>Subscription Start Date</dt>
            <dd className="font-bold text-slate-900"><time dateTime={isoDate(startsOn)}>{formatPlanDate(startsOn)}</time></dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>Ends On</dt>
            <dd className="font-bold text-slate-900"><time dateTime={isoDate(endsOn)}>{formatPlanDate(endsOn)}</time></dd>
          </div>
        </dl>
        {q.discount > 0 && (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-emerald-100 px-3.5 py-2.5 text-[13px] font-bold text-emerald-900">
            <span>Discount ({option.discount}%)</span>
            <span>−{inr(q.discount)}</span>
          </div>
        )}
        {advanced && (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-indigo-100 px-3.5 py-2.5 text-[13px] font-bold text-indigo-900">
            <span>{ADVANCED.title} (1 month)</span>
            <span>+{inr(q.addOn)}</span>
          </div>
        )}
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <span className="text-[17px] font-bold text-slate-900">Total Amount</span>
          <span className="text-[19px] font-extrabold text-slate-900">{inr(q.payable)}</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-slate-700">
          Total <strong className="font-bold text-slate-900">{q.profiles.toLocaleString('en-IN')} Profiles</strong>
        </p>
      </div>

      {/* Button only for now: it does not navigate anywhere. Wire the payment step to its onClick later. */}
      <button
        type="button"
        className={`${PRIMARY_BTN} mt-5 w-full`}
        style={PRIMARY_BG}
      >
        Proceed to Pay
        <span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-white text-[#6B47E6]" aria-hidden="true">
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
        </span>
      </button>
    </article>
  );
}

/* ----------------------------------------------------------------- page */

export default function Pricing() {
  useDocumentMeta(PRICING_SEO);

  // Back from sign-up / sign-in with ?plan=starter|growth: bring that plan's card into view, then drop the param.
  const [params, setParams] = useSearchParams();
  const wantedPlan = params.get('plan');
  useEffect(() => {
    if (!wantedPlan) return;
    if (PLANS.some((p) => p.id === wantedPlan && p.cta.requiresAuth)) {
      window.setTimeout(() => goToCard({ preventDefault() {} }, 'plan-' + wantedPlan), 150);
    }
    setParams({}, { replace: true });
  }, [wantedPlan, setParams]);

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: PRICING_FAQS.items.map((f) => ({
      '@type': 'Question',
      name: f.q.replace(/^\d+\.\s*/, ''),
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="min-w-0 max-w-full overflow-x-clip pb-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <PageHero tag={PRICING_HERO.tag} title={PRICING_HERO.h1} accent={PRICING_HERO.accent} body={PRICING_HERO.body} />
      <PlanCards />
      <Reviews />
      <Faq items={PRICING_FAQS.items} heading={PRICING_FAQS.h2} id="pricing-faq" />
      <FinalCta />
    </div>
  );
}
