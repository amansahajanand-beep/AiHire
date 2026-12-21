import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { checkSession, hasValidSession, setPostAuthTarget } from '../api/postAuthTarget';
import { testPurchase } from '../api/billing';
import { fetchMe } from '../api/auth';
import { setAuthSession } from '../api/config';
import { Check, ChevronDown, ChevronRight, Crown, Gem, Rocket, Star, TrendingUp, UsersRound, X } from 'lucide-react';
import useDocumentMeta from '../hooks/useDocumentMeta';
import useWithoutHeadTags from '../hooks/useWithoutHeadTags';
import { formatPlanDate, isoDate, planEndDate } from '../utils/planDuration';
import { CARD, PRIMARY_BG, PRIMARY_BTN, PageHero } from './company/ui';
import { Faq, FinalCta, Reviews } from './Landing';
import PlanSelect from './pricing/PlanSelect';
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
import { BREADCRUMB_JSON_LD, FAQ_JSON_LD, PRODUCT_JSON_LD } from './pricing/schema';

/* The plan buttons (Get Started / Talk to Us) use the same violet as the home page's main "Start For Free" button
   (BTN_TONES.hero in Landing.jsx) and its shared `btn-grad-3d` style, so the CTA looks the same on every page. */
const PLAN_CTA_STYLE = {
  background: 'linear-gradient(135deg, #7656EE 0%, #5330D0 100%)',
  '--btn-rim': '#3A1FA3',
  '--btn-glow': 'rgba(83, 48, 208, 0.7)',
};
const PLAN_CTA_CLASS = PRIMARY_BTN.replace('btn-primary-3d', 'btn-grad-3d');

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

const SESSION_NOTICE_EVENT = 'hirescop:session-unconfirmed';

/**
 * Get Started gate for paid plans. Signed-in visitors continue to `to`; signed-out visitors are sent to the sign-up page
 * (/register) and come back to `returnTo` (the plan travels in its ?plan= query) once they sign up or sign in.
 */
export function useGetStarted() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const getStarted = async (event, { to, returnTo, onSignedIn }) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const status = await checkSession();
      if (status === 'valid') {
        if (onSignedIn) onSignedIn();
        else navigate(to);
      } else if (status === 'invalid') {
        setPostAuthTarget(returnTo);
        navigate('/register');
      } else {
        // The server did not confirm the session (timeout / error). Never treat that as signed in, and do not bounce
        // someone who may well be signed in to the sign-up page either: tell them and let them retry.
        window.dispatchEvent(new CustomEvent(SESSION_NOTICE_EVENT));
      }
    } finally {
      setBusy(false);
    }
  };
  return getStarted;
}

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
// Icon tile shown before each plan name.
const PLAN_ICONS = { free: Rocket, starter: Star, growth: TrendingUp, enterprise: Gem };
/** Marks the Advanced Intelligence add-on: a crown tile (same look as the plan icons) in place of the old PREMIUM pill. */
function PremiumMark() {
  return (
    <span role="img" aria-label="Premium" title="Premium" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
      <Crown className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

/* ----------------------------------------------------------- plan cards */

function Mark({ on }) {
  return on ? (
    <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-indigo-400 text-indigo-600" role="img" aria-label="Included">
      <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
    </span>
  ) : (
    <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-rose-400 text-rose-500" role="img" aria-label="Not included">
      <X className="h-3 w-3" strokeWidth={3} aria-hidden />
    </span>
  );
}

function DetailValue({ value }) {
  if (value === true) return <Check className="h-4 w-4 text-emerald-700" strokeWidth={3} aria-label="Included" />;
  if (value === null) return <span role="img" aria-label="Not available">—</span>;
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
        className="flex w-full items-center gap-2.5 py-2.5 min-h-11 lg:min-h-0 text-left text-[13px] font-semibold text-slate-900 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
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

/** The plan's main button (shared by the full card and the sticky plan bar so both behave identically). */
function PlanCta({ plan, onPick, className }) {
  const getStarted = useGetStarted();
  return plan.cta.scrollTo ? (
    // Starter / Growth: take the visitor to that plan's "Pay for Longer, Save More" card.
    <a href={`#${plan.cta.scrollTo}`} onClick={(e) => goToCard(e, plan.cta.scrollTo)} className={className} style={PLAN_CTA_STYLE}>
      {plan.cta.label}
    </a>
  ) : (
    <Link
      to={plan.cta.to}
      onClick={plan.cta.requiresAuth ? (e) => getStarted(e, { to: plan.cta.continueTo || plan.cta.to, returnTo: `/pricing?plan=${plan.id}`, onSignedIn: () => onPick(plan.id) }) : undefined}
      className={className}
      style={PLAN_CTA_STYLE}
    >
      {plan.cta.label}
    </Link>
  );
}

function PlanCard({ plan, onPick }) {
  const PlanIcon = PLAN_ICONS[plan.id];
  const [coreOpen, setCoreOpen] = useState(null);
  const [advOpen, setAdvOpen] = useState(null);
  // Every plan lists the last three add-on features; 100-Point Evaluation is shown under Core features.
  const advancedItems = ADVANCED.items.slice(1);
  const advancedDetails = ADVANCED.details.slice(1);
  return (
    <article
      id={`plan-${plan.id}`}
      className={`lp-card relative flex min-w-0 scroll-mt-40 flex-col rounded-2xl bg-white p-5 sm:p-6 ${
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

      <div data-plan-name className="flex items-center gap-2.5">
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
      <p data-plan-tagline className="mt-2 sm:min-h-[2.5em] text-[12.5px] leading-snug text-slate-700">{plan.tagline}</p>

      <PlanCta plan={plan} onPick={onPick} className={`${PLAN_CTA_CLASS} mt-4 w-full`} />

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
          <div key={label} className="flex items-start justify-between gap-2 py-2">
            <dt className="text-slate-700">{label}</dt>
            <dd className="flex min-h-[1.25em] items-center justify-end text-right font-bold text-slate-900">
              <DetailValue value={value} />
            </dd>
          </div>
        ))}
        {plan.comingSoon && (
          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-slate-700">{plan.comingSoon}</dt>
            <dd className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">Coming Soon</dd>
          </div>
        )}
      </dl>

      <div className="mt-auto pt-5">
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
          <div className="flex items-center gap-2.5">
            <PremiumMark />
            <p className="min-w-0 text-[14px] font-bold leading-tight text-indigo-700">{ADVANCED.title}</p>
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

function PlanCards({ onPick, cardsRef }) {
  return (
    <section ref={cardsRef} aria-label="HireScop plans" className="mx-auto mt-2 w-[92%] max-w-[1240px] sm:mt-4">
      <div className="grid items-stretch gap-x-5 gap-y-12 pt-6 sm:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} onPick={onPick} />)}
      </div>
    </section>
  );
}

/*
 * Sticky plan bar. The four full cards are about 1,300px tall (taller than most screens), so pinning them whole would
 * cover the entire page. Instead, once the plan names, prices and taglines of the cards section scroll under the site header, this
 * compact bar pins under the header with the same four plans while the rest of the cards section scrolls beneath it.
 * It hides again when the bottom of the cards section reaches it, so it never overlaps the content that follows.
 * Laptop and larger only (lg, 1024px+): it is hidden on phones and tablets.
 * It adds no height to the page (a zero-height sticky wrapper), so nothing jumps.
 */
const HEADER_H = 65; // the fixed site header

function StickyPlanBar({ onPick, cardsRef }) {
  const [show, setShow] = useState(false);
  const barRef = useRef(null);
  useEffect(() => {
    let raf = 0;
    // Pure geometry, no pixel constants, so it stays right when the page height changes (opened lists, resizing):
    //   show  = the top edge of the first card has reached under the site header, and
    //   hide  = the bottom of the cards section has reached the bar's area, so the bar never overlaps what follows.
    const update = () => {
      raf = 0;
      const section = cardsRef.current;
      if (!section) return;
      const barH = barRef.current?.offsetHeight || 0;
      // The bar replaces the card headers (icon, plan name, price and tagline), so it appears once the plan-name row (icon + name) has fully scrolled under the header.
      const firstName = section.querySelector('[data-plan-name]');
      const buttonGone = firstName ? firstName.getBoundingClientRect().bottom < HEADER_H : false;
      const sectionEnded = section.getBoundingClientRect().bottom <= HEADER_H + barH;
      setShow(buttonGone && !sectionEnded);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    ro?.observe(cardsRef.current);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      ro?.disconnect();
    };
  }, [cardsRef]);

  return (
    <div className="sticky z-40 hidden h-0 lg:block" style={{ top: HEADER_H }} data-sticky-plans>
      <div
        ref={barRef}
        aria-hidden={!show}
        inert={!show}
        className={`absolute inset-x-0 top-0 border-b border-slate-200 bg-white shadow-[0_8px_20px_-12px_rgba(18,18,28,0.25)] transition-[opacity,transform] duration-200 motion-reduce:transition-none ${
          show ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
        }`}
      >
        <ul aria-label="Plans" className="mx-auto grid w-[96%] max-w-[1240px] grid-cols-4 gap-1.5 py-2 sm:gap-3">
          {PLANS.map((plan) => (
            <li
              key={plan.id}
              className={`flex min-w-0 flex-col items-center justify-between gap-1 rounded-xl border px-1.5 py-1.5 text-center sm:flex-row sm:px-3 sm:text-left ${
                plan.popular ? 'border-indigo-600 bg-indigo-50/60' : 'border-slate-200/80 bg-white'
              }`}
            >
              <a href={`#plan-${plan.id}`} className="-mx-2 flex min-h-10 min-w-0 flex-col justify-center px-2 leading-tight">
                <span className="block truncate text-[11px] font-bold text-indigo-600 sm:text-[13px]">{plan.name}</span>
                <span className="block truncate text-[11px] font-extrabold text-slate-900 sm:text-[14px]">
                  {plan.priceLead ? `${plan.priceLead} ` : ''}{plan.price}
                  {plan.per && plan.priceLead ? (
                    <>
                      {/* Long unit (Enterprise): the bar shows a short form on wide screens; the full text stays for screen readers. */}
                      <span className="sr-only"> {plan.per}</span>
                      <span aria-hidden="true" className="hidden text-[11px] font-medium text-slate-600 min-[1292px]:inline"> {plan.per.replace(/\s*Screening/i, '')}</span>
                    </>
                  ) : (
                    plan.per && <span className="hidden text-[11px] font-medium text-slate-600 lg:inline"> {plan.per}</span>
                  )}
                </span>
              </a>
              <PlanCta
                plan={plan}
                onPick={onPick}
                className="btn-3d btn-grad-3d hidden min-h-10 shrink-0 items-center justify-center rounded-lg px-4 py-2 text-[13px] font-semibold text-white lg:inline-flex"
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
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
          <span className={`block text-[20px] font-extrabold leading-tight ${selected ? 'text-indigo-600' : 'text-slate-900'}`}>{inr(q.total)}</span>
          {q.discount > 0 && <span className="block text-[12px] font-bold text-emerald-800">Only {inr(q.perMonth)} / month</span>}
        </span>
      </span>
    </label>
  );
}

// Outline icon shown before the plan title on the duration card (Starter and Growth).
const DURATION_ICONS = { starter: UsersRound, growth: TrendingUp };

/** Proceed to Pay button, secure-checkout line and terms text. Only local development records a (test) purchase; with no payment gateway yet, the live site explains that nothing was charged or changed. */
function PayBlock({ plan, option, advanced }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [noGateway, setNoGateway] = useState(false);
  // Local development only, until the payment gateway exists: record the purchase (plan + invoice) as if it was paid.
  const pay = async () => {
    if (busy) return;
    if (!import.meta.env.DEV) {
      // No payment gateway is connected yet: say so, instead of a click that silently does nothing. The plan is NOT changed.
      setNoGateway(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await testPurchase({ planId: plan.id, months: option.months ?? 1, advanced });
      setAuthSession({ user: await fetchMe() });
      navigate('/settings?section=billing');
    } catch (e) {
      setError(e.message || 'Could not complete the purchase.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {/* Only does something in local development for now. Wire the real payment step in here later. */}
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className={`${PRIMARY_BTN} group mt-5 w-full !gap-1.5 !font-mono !text-[14px] !font-semibold antialiased !will-change-auto hover:![transform:translateY(-2px)] active:![transform:translateY(2px)]`}
        style={PRIMARY_BG}
      >
        {busy ? 'Processing...' : 'Proceed to Pay'}
        <ChevronRight className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" strokeWidth={3} aria-hidden="true" />
      </button>

      {error && <p role="alert" className="mt-3 text-center text-[12px] text-red-600">{error}</p>}
      {noGateway && (
        <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-center text-[12.5px] leading-relaxed text-amber-900">
          Online payment isn&rsquo;t available yet, so nothing was charged and your plan has not changed. To upgrade now,{' '}
          <Link to="/contact-us" className="font-semibold underline underline-offset-2">contact us</Link> and we&rsquo;ll set it up for you.
        </p>
      )}
      <p className="mt-4 flex items-center justify-center gap-2 font-mono text-[12px] font-medium leading-snug text-indigo-700">
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white" aria-hidden="true">
          <Check className="h-3 w-3" strokeWidth={3.5} />
        </span>
        Secure checkout. Your payment details are encrypted.
      </p>
      <p className="mt-3 text-center text-[11.5px] leading-relaxed text-slate-500">
        By clicking Proceed to Pay, you accept HireScop&rsquo;s{' '}
        <Link to="/terms-and-conditions" className="font-normal text-slate-500 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-indigo-600">Terms &amp; Condition</Link>{' '}
        and confirm you have read our{' '}
        <Link to="/privacy-policy" className="font-normal text-slate-500 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-indigo-600">Privacy Policy</Link>.
      </p>
    </>
  );
}

function ThanksBanner() {
  return (
    <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-100/70 px-3 py-2.5 text-[12px] font-medium text-slate-900 sm:text-[11.5px]">
      <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
      <span className="text-balance sm:whitespace-nowrap">Thanks for choosing HireScop. Start your <span className="whitespace-nowrap">Hiring Journey!</span></span>
    </p>
  );
}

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
      {(
        <div className="flex items-start justify-between gap-3">
          <h3 className="flex items-center gap-2 text-[24px] font-bold tracking-[-0.02em] text-indigo-600">
            {DurationIcon && <DurationIcon className="h-[22px] w-[22px] shrink-0" strokeWidth={2} aria-hidden="true" />}
            {plan.name}
          </h3>
          {action}
        </div>
      )}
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
            <PremiumMark />
          </span>
          <span className="mt-1 block text-[12.5px] text-slate-700">
            +<strong className="font-bold text-slate-900">{inr(plan.addOn)}</strong> for 30 days. Renew whenever you need it.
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
            <dt className="font-bold">Selected Plan</dt>
            <dd className="font-bold text-slate-900">{plan.name}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="font-bold">Plan Duration</dt>
            <dd className="font-bold text-slate-900">{option.label}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="font-bold">Subscription Start Date</dt>
            <dd className="font-bold text-slate-900"><time dateTime={isoDate(startsOn)}>{formatPlanDate(startsOn)}</time></dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="font-bold">Ends On</dt>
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
            <span>{ADVANCED.title} (30 days)</span>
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

      <PayBlock plan={plan} option={option} advanced={advanced} />
      <ThanksBanner />
    </article>
  );
}

/* ------------------------------------------------------ plan popup */

// Plan facts listed under "What's included" in the popup (taken from the plan data, nothing invented).
const INCLUDED_DETAILS = ['Users', 'Create jobs', 'AI Agents', 'CVs analyzed in single scanning', 'Resume format', 'Space storage', 'Integrations'];

function SummaryRow({ label, children, strong }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[13.5px] text-slate-700">
      <dt className={strong ? 'font-bold' : ''}>{label}</dt>
      <dd className="text-right font-bold text-slate-900">{children}</dd>
    </div>
  );
}

/**
 * Two-column checkout inside the popup: plan + duration choices on the left, order summary and what's included on the
 * right (stacked on phones). Same quote() maths, add-on and date helpers as the rest of the page.
 */
function PlanCheckout({ plan, titleId, picker, initialDuration, onDurationChange }) {
  const [durationId, setDurationId] = useState(
    DURATION.options.some((o) => o.id === initialDuration) ? initialDuration : DURATION.defaultOption,
  );
  const [advanced, setAdvanced] = useState(false);
  const option = DURATION.options.find((o) => o.id === durationId);
  const chooseDuration = (id) => {
    setDurationId(id);
    onDurationChange?.(id);
  };
  const startsOn = new Date();
  const endsOn = planEndDate(startsOn, option);
  const q = quote(plan, option, advanced);
  const info = PLANS.find((x) => x.id === plan.id);
  const advancedId = `${plan.id}-popup-advanced`;
  // Popup only: on Starter, 100-Point Evaluation is part of the add-on and is listed last (Growth already includes it).
  const advancedItems = [...ADVANCED.items.slice(1), ...(plan.id === 'starter' ? [ADVANCED.items[0]] : [])];
  const included = [
    ...CORE_FEATURES.filter((_, i) => info.core[i]),
    ...info.details
      .filter(([label, value]) => INCLUDED_DETAILS.includes(label) && value !== null)
      .map(([label, value]) => (value === true ? label : `${label}: ${value}`)),
  ];

  return (
    <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:grid-rows-[auto_1fr]">
      <section className="min-w-0 p-5 sm:p-7 lg:col-start-1 lg:row-start-1">
        <div className="flex items-start justify-between gap-3 pr-10 lg:pr-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 sm:text-[24px]">
              Choose Your <span className="text-indigo-600">Plan</span>
            </h2>
            <p className="mt-1 text-[12.5px] text-slate-700">
              <strong className="font-bold text-slate-900">{inr(plan.monthly)}</strong> / month ·{' '}
              <strong className="font-bold text-slate-900">{plan.profiles}</strong> Profiles / month
            </p>
          </div>
          {picker}
        </div>

        {/* mt-[3.25rem]: leaves room for the open plan dropdown, so it never covers the first duration price */}
        <fieldset className="mt-[3.25rem] min-w-0">
          <legend className="sr-only">{DURATION.legend}</legend>
          <div className="space-y-3">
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
              <PremiumMark />
            </span>
            <span className="mt-1 block text-[12.5px] text-slate-700">
              +<strong className="font-bold text-slate-900">{inr(plan.addOn)}</strong> for 30 days. Renew whenever you need it.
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
      </section>

      <aside className="min-w-0 border-t border-indigo-100/70 bg-indigo-50/40 p-5 sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-t-0" aria-live="polite">
        <h3 className="text-[12.5px] font-bold uppercase tracking-[0.12em] text-slate-500">Order Summary</h3>
        <div className="mt-3 rounded-2xl border border-indigo-100 bg-white/70 p-4 sm:p-5">
          <p className="text-[15px] font-semibold text-slate-700">
            <strong className="font-extrabold text-slate-900">{q.profiles.toLocaleString('en-IN')}</strong> Profiles
          </p>
          <p className="mt-0.5 text-[12.5px] text-slate-600">{plan.name} · {option.months} months</p>
          <dl className="mt-3 space-y-2 border-t border-slate-200 pt-3">
            <SummaryRow label="Selected Plan" strong>{plan.name}</SummaryRow>
            <SummaryRow label="Plan Duration" strong>{option.label}</SummaryRow>
            <SummaryRow label="Subscription Start Date" strong><time dateTime={isoDate(startsOn)}>{formatPlanDate(startsOn)}</time></SummaryRow>
            <SummaryRow label="Ends On" strong><time dateTime={isoDate(endsOn)}>{formatPlanDate(endsOn)}</time></SummaryRow>
          </dl>
          <dl className="mt-3 space-y-2 border-t border-slate-200 pt-3">
            <SummaryRow label="Original Price">
              <span className={q.discount > 0 ? 'text-slate-600 line-through' : ''}>{inr(q.original)}</span>
            </SummaryRow>
            {q.discount > 0 && (
              <div className="flex items-baseline justify-between gap-3 text-[13.5px] font-bold text-emerald-700">
                <dt>You Save ({option.discount}%)</dt>
                <dd>−{inr(q.discount)}</dd>
              </div>
            )}
            {advanced && (
              <div className="flex items-baseline justify-between gap-3 text-[13.5px] font-bold text-indigo-700">
                <dt>{ADVANCED.title} (30 days)</dt>
                <dd>+{inr(q.addOn)}</dd>
              </div>
            )}
          </dl>
          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-slate-200 pt-3">
            <span className="text-[17px] font-bold text-slate-900">Total Amount</span>
            <span className="text-[24px] font-extrabold tracking-[-0.02em] text-slate-900">{inr(q.payable)}</span>
          </div>
        </div>

        <h3 className="mt-6 text-[12.5px] font-bold uppercase tracking-[0.12em] text-slate-500">What&rsquo;s included</h3>
        <ul className="mt-3 space-y-2">
          {included.map((label) => (
            <li key={label} className="flex items-start gap-2.5 text-[13px] leading-snug text-slate-800">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" strokeWidth={2.5} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] leading-relaxed text-slate-600">
          ₹{plan.extraProfile} each for Extra profiles after your limit is over for {plan.name}
        </p>
        <ThanksBanner />
      </aside>

      <div className="px-5 pb-6 sm:px-7 lg:col-start-1 lg:row-start-2 lg:self-start">
        <PayBlock plan={plan} option={option} advanced={advanced} />
      </div>
    </div>
  );
}

/**
 * "Get Started" on Starter / Growth opens this popup (no navigation): pick the plan from the dropdown, pick 3 / 6 / 12
 * months, see the order summary. Prices, discounts and end dates are the ones used everywhere else on the page.
 */
function PlanPickerModal({ initialPlan, onClose }) {
  const [planId, setPlanId] = useState(initialPlan);
  const [durationId, setDurationId] = useState(null);
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const titleId = useId();
  const duration = DURATION.plans.find((p) => p.id === planId);
  // Switching plans remounts the checkout (each plan starts fresh), which would drop keyboard focus: put it back on the dropdown.
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    panelRef.current?.querySelector('button[aria-label="Choose plan"]')?.focus();
  }, [planId]);
  const changePlan = (id) => {
    if (id !== planId) refocus.current = true;
    setPlanId(id);
  };

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e) => {
      // The plan dropdown handles its own Escape (it calls preventDefault); only close the popup when it did not.
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = panelRef.current?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!nodes || nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[92vh] w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/80 bg-white shadow-[0_30px_80px_-20px_rgba(79,70,229,0.45)] lg:max-w-[1000px]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 lg:bg-white/80"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <PlanCheckout
          key={duration.id}
          plan={duration}
          titleId={titleId}
          picker={<PlanSelect plans={DURATION.plans} value={planId} onChange={changePlan} />}
          initialDuration={durationId}
          onDurationChange={setDurationId}
        />
      </div>
    </div>,
    document.body,
  );
}

/* ----------------------------------------------------------------- page */

// One JSON-LD block, indented so it is easy to read in DevTools, with an HTML comment above it saying which schema it is
// (React cannot render comments itself, so the ref callback inserts it next to the <script>).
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
  return (
    <script
      ref={addLabel}
      data-plans-ld={label.toLowerCase()}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema, null, 2) }}
    />
  );
}

export default function Pricing() {
  useDocumentMeta(PRICING_SEO);
  useWithoutHeadTags('meta[name="keywords"]'); // the site-wide keywords from index.html do not belong on the pricing page

  // Plan popup (Starter / Growth). Back from sign-up / sign-in with ?plan=starter|growth: reopen it on that plan
  // (only for a valid session, so the sign-in gate cannot be skipped by typing the URL), then drop the param.
  const [pickerPlan, setPickerPlan] = useState(null);
  // Shown when the server could not confirm the session (timeout / server error) instead of guessing either way.
  const [sessionNotice, setSessionNotice] = useState(false);
  useEffect(() => {
    let timer;
    const show = () => {
      setSessionNotice(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSessionNotice(false), 7000);
    };
    window.addEventListener(SESSION_NOTICE_EVENT, show);
    return () => {
      window.removeEventListener(SESSION_NOTICE_EVENT, show);
      window.clearTimeout(timer);
    };
  }, []);
  const cardsRef = useRef(null);
  const [params, setParams] = useSearchParams();
  const wantedPlan = params.get('plan');
  useEffect(() => {
    if (!wantedPlan) return;
    if (PLANS.some((p) => p.id === wantedPlan && p.cta.requiresAuth)) {
      hasValidSession().then((ok) => {
        if (ok) setPickerPlan(wantedPlan);
      });
    }
    setParams({}, { replace: true });
  }, [wantedPlan, setParams]);

  return (
    <div className="min-w-0 max-w-full overflow-x-clip pb-4">
      {[PRODUCT_JSON_LD, BREADCRUMB_JSON_LD, FAQ_JSON_LD].map((schema) => (
        <JsonLd key={schema['@type']} schema={schema} />
      ))}
      <PageHero tag={PRICING_HERO.tag} title={PRICING_HERO.h1} accent={PRICING_HERO.accent} body={PRICING_HERO.body} />
      <StickyPlanBar onPick={setPickerPlan} cardsRef={cardsRef} />
      <PlanCards onPick={setPickerPlan} cardsRef={cardsRef} />
      {pickerPlan && <PlanPickerModal initialPlan={pickerPlan} onClose={() => setPickerPlan(null)} />}
      {sessionNotice && (
        <div
          role="alert"
          className="fixed bottom-6 left-1/2 z-[70] w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-3 text-center text-[13px] font-medium text-white shadow-[0_12px_32px_-8px_rgba(18,18,28,0.5)]"
        >
          We couldn&rsquo;t confirm your session right now. Please check your connection and try again.
        </div>
      )}
      <Reviews />
      <Faq items={PRICING_FAQS.items} heading={PRICING_FAQS.h2} id="pricing-faq" />
      <FinalCta />
    </div>
  );
}
