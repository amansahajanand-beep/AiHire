import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import useDocumentMeta from '../hooks/useDocumentMeta';
import { CARD, H2, PRIMARY_BG, PRIMARY_BTN, PageHero, WRAP } from './company/ui';
import { Faq, FinalCta, Reviews } from './Landing';
import {
  ADVANCED,
  CORE_FEATURES,
  DURATION,
  PLANS,
  PRICING_FAQS,
  PRICING_HERO,
  PRICING_SEO,
} from './pricing/content';

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
const PREMIUM_BADGE = 'rounded-full bg-indigo-700 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white';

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

function PlanCard({ plan }) {
  const [open, setOpen] = useState(false);
  const advancedItems = plan.advanced.items.length === 4 ? ADVANCED.items : ADVANCED.items.slice(1);
  return (
    <article
      className={`lp-card relative flex min-w-0 flex-col rounded-2xl bg-white p-5 sm:p-6 ${
        plan.popular
          ? 'border-2 border-indigo-600 shadow-[0_18px_40px_-18px_rgba(79,70,229,0.55)]'
          : 'border border-slate-200/80 shadow-[0_1px_2px_rgba(18,18,28,0.04)]'
      }`}
    >
      {plan.popular && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-700 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
          Most Popular
        </span>
      )}

      <h3 className="text-[20px] font-bold tracking-[-0.01em] text-indigo-600">{plan.name}</h3>
      <p className="mt-2 flex sm:min-h-[3.6rem] flex-wrap content-start items-baseline gap-x-1.5 text-slate-900">
        {plan.priceLead && <span className="text-[13px] text-slate-700">{plan.priceLead}</span>}
        <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em]">{plan.price}</span>
        {plan.per && <span className="text-[12.5px] text-slate-700">{plan.per}</span>}
      </p>
      <p className="mt-2 sm:min-h-[2.5em] text-[12.5px] leading-snug text-slate-700">{plan.tagline}</p>

      <Link to={plan.cta.to} className={`${PRIMARY_BTN} mt-4 w-full`} style={PRIMARY_BG}>
        {plan.cta.label}
      </Link>

      <p className="mt-6 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-slate-700">Core features</p>
      <ul className="mt-2 divide-y divide-slate-100">
        {CORE_FEATURES.map((label, i) => (
          <li key={label} className="flex items-center gap-2.5 py-2.5 text-[13px] font-semibold text-slate-900">
            <Mark on={plan.core[i]} /> {label}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={`details-${plan.id}`}
        className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-700 hover:bg-slate-50 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        Plan details
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <dl id={`details-${plan.id}`} hidden={!open} className="mt-2 divide-y divide-slate-100 text-[12px]">
        {plan.details.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-3 py-2">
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
            <h4 className="text-[14px] font-bold leading-tight text-indigo-700">{ADVANCED.title}</h4>
            <span className={PREMIUM_BADGE}>{ADVANCED.badge}</span>
          </div>
          {plan.advanced.price && <p className="mt-1 text-[12px] text-slate-700">{plan.advanced.price}</p>}
          <ul className="mt-3 space-y-2.5">
            {advancedItems.map((label, i) => (
              <li key={label} className="flex items-start gap-2.5 text-[12.5px] font-semibold leading-snug text-slate-900">
                <Mark on={plan.advanced.items[i]} /> {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

function PlanCards() {
  return (
    <section aria-labelledby="plans-heading" className={`${WRAP} mt-12 sm:mt-14`}>
      <h2 id="plans-heading" className="sr-only">HireScop plans: Free, Starter, Growth and Enterprise</h2>
      <div className="grid items-start gap-5 pt-3 sm:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
      </div>
    </section>
  );
}

/* ------------------------------------------------------ duration + add-on */

// Totals follow the pricing design: price = monthly x months, discount rounded to the rupee, per-month rounded.
function quote(plan, months, discountPct, withAdvanced) {
  const original = plan.monthly * months;
  const discount = Math.round((original * discountPct) / 100);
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
  const q = quote(plan, option.months, option.discount, false);
  const id = `${plan.id}-${option.months}`;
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
            <span className="text-[15px] font-semibold text-slate-900">{option.months} months</span>
            {option.discount > 0 && (
              <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">Save {option.discount}%</span>
            )}
            {option.best && <span className="rounded-md bg-emerald-700 px-1.5 py-0.5 text-[11px] font-bold text-white">Best value</span>}
          </span>
          <span className="mt-0.5 block text-[12.5px] text-slate-700">{q.profiles.toLocaleString('en-IN')} Profiles</span>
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

function DurationCard({ plan }) {
  const [months, setMonths] = useState(12);
  const [advanced, setAdvanced] = useState(false);
  const option = DURATION.options.find((o) => o.months === months);
  const q = quote(plan, months, option.discount, advanced);
  const advancedId = `${plan.id}-advanced`;
  const advancedItems = ADVANCED.items.slice(1);

  return (
    <article className={`${CARD} flex min-w-0 flex-col p-5 sm:p-7`}>
      <h3 className="text-[24px] font-bold tracking-[-0.02em] text-indigo-600">{plan.name}</h3>
      <p className="mt-0.5 text-[13px] text-slate-700">
        <strong className="font-bold text-slate-900">{inr(plan.monthly)}</strong> / month ·{' '}
        <strong className="font-bold text-slate-900">{plan.profiles}</strong> Profiles / month
      </p>

      <fieldset className="mt-6 min-w-0">
        <legend className="text-[16px] font-bold text-slate-900">{DURATION.legend}</legend>
        <div className="mt-3 space-y-3">
          {DURATION.options.map((o) => (
            <DurationOption key={o.months} plan={plan} option={o} selected={months === o.months} onSelect={() => setMonths(o.months)} />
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
          <span>{plan.name} · {months} months</span>
          <span>{inr(q.original)}</span>
        </div>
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
          <span className="text-[17px] font-bold text-slate-900">Total</span>
          <span className="text-[19px] font-extrabold text-slate-900">{inr(q.payable)}</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-slate-700">
          Total <strong className="font-bold text-slate-900">{q.profiles.toLocaleString('en-IN')} Profiles</strong>
        </p>
      </div>

      <Link to="/register" className={`${PRIMARY_BTN} mt-5 w-full`} style={PRIMARY_BG}>
        {q.discount > 0 ? `Get ${months} months & Save ${inr(q.discount)}` : `Get ${months} months`}
      </Link>
    </article>
  );
}

function DurationSection() {
  const { note } = DURATION;
  return (
    <section aria-labelledby="duration-heading" className={`${WRAP} mt-20 sm:mt-24`}>
      <div className="text-center">
        <h2 id="duration-heading" className={H2}>{DURATION.h2}</h2>
        <p className="mx-auto mt-4 max-w-[560px] text-[13.5px] leading-relaxed text-slate-700">{DURATION.body}</p>
        <p className="mt-5 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-[13px] font-bold text-emerald-800">
          {DURATION.highlight}
        </p>
      </div>
      <div className="mx-auto mt-10 grid max-w-[1000px] items-start gap-5 md:grid-cols-2">
        {DURATION.plans.map((plan) => <DurationCard key={plan.id} plan={plan} />)}
      </div>
      <p className="mx-auto mt-6 max-w-[760px] text-center text-[12px] leading-relaxed text-slate-700">
        {note.before}
        <span className="rounded border border-dashed border-amber-300 bg-amber-50 px-1 py-0.5 font-semibold text-amber-700">{note.placeholder}</span>
        {note.after}
      </p>
    </section>
  );
}

/* ----------------------------------------------------------------- page */

export default function Pricing() {
  useDocumentMeta(PRICING_SEO);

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
      <DurationSection />
      <Reviews />
      <Faq items={PRICING_FAQS.items} heading={PRICING_FAQS.h2} id="pricing-faq" />
      <FinalCta />
    </div>
  );
}
