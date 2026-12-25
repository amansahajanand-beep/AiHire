import { useState } from 'react';
import { ChevronRight, PlusCircle, Info } from 'lucide-react';
import { DURATION } from '../../pages/pricing/content';
import { PRIMARY_BG, PRIMARY_BTN } from '../../pages/company/ui';

/** Price of one extra profile screening, from the Pricing page's own plan data (Starter ₹15, Growth ₹10). null = not sold. */
export const extraProfilePrice = (planId) => DURATION.plans.find((p) => p.id === planId)?.extraProfile ?? null;

/** The most extra profiles that can be bought in one go, on every plan. */
export const MAX_EXTRA_PROFILES = 500;

/** Quantity must be a whole number from 1 to 500, typed as plain digits ("0", "-2", "1.5", "abc", "" and "501" are all invalid). */
export const parseQuantity = (raw) => {
  const text = String(raw).trim();
  if (!/^[1-9]\d{0,6}$/.test(text)) return null;
  const n = Number(text);
  return n <= MAX_EXTRA_PROFILES ? n : null;
};

/**
 * What the number box lets through while the user types: digits only, no leading zeros, and never above the 500 limit
 * (typing or pasting something bigger turns into 500). An empty box stays empty so the user can retype.
 */
export const cleanQuantity = (text) => {
  const digits = String(text).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (digits === '') return '';
  return digits.length > String(MAX_EXTRA_PROFILES).length || Number(digits) > MAX_EXTRA_PROFILES ? String(MAX_EXTRA_PROFILES) : digits;
};

const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

/** Quick picks shown as chips, and the range the slider covers. The number box follows the same 1 to 500 limit. */
const QTY_PRESETS = [1, 10, 25, 50, 100, 250, 500];
const QTY_MIN = 1;
const QTY_MAX = MAX_EXTRA_PROFILES;

/*
 * "Need More Profile Screenings?" Shown when the plan's included monthly screenings are used up. UI only for now: the
 * button never opens a payment, adds credits or confirms anything. It just says the feature is coming.
 */
export default function ExtraProfiles({ planId, low = null, usedUp = true, className = '' }) {
  const price = extraProfilePrice(planId);
  const [raw, setRaw] = useState('25');
  const [note, setNote] = useState(false);
  if (price == null) return null;
  const qty = parseQuantity(raw);
  const invalid = qty === null;
  const sliderValue = invalid ? QTY_MIN : qty;
  return (
    <section
      data-extra-profiles
      data-extra-low={low ? 'on' : undefined}
      className={`@container rounded-2xl border p-4 sm:p-5 ${low
        ? 'border-indigo-400 bg-gradient-to-br from-indigo-100/80 via-white to-violet-100/70 ring-2 ring-indigo-200'
        : 'border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60'} ${className}`}
    >
      <div className="flex items-start gap-3">
        <span className={`w-9 h-9 rounded-xl bg-white border flex items-center justify-center shrink-0 ${low ? 'border-indigo-300' : 'border-indigo-100'}`}>
          <PlusCircle className={`w-4 h-4 text-indigo-600`} strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 className="card-title">Need More Profile Screenings?</h3>
            {low && (
              <span data-extra-low-pill className="inline-flex items-center rounded-full bg-indigo-600 px-2.5 py-0.5 text-meta font-semibold tabular-nums text-white">
                {low.remaining} of {low.limit} left
              </span>
            )}
          </div>
          <p className="mt-1 text-ui text-slate-600">
            {low
              ? <>Only <strong className="font-semibold text-slate-900">{low.remaining} of {low.limit}</strong> screenings remaining this month. </>
              : usedUp ? 'You have used all the screenings included in your plan this month. ' : ''}
            Buy additional screening credits for just <strong className="font-semibold text-slate-900">{rupees(price)}</strong> per profile.
          </p>
        </div>
      </div>

      {/* Quantity picker: quick-pick chips, a slider and a number box, all bound to the same value. */}
      <div className="mt-4">
        <label htmlFor="extra-profile-qty" className="field-label">Extra profiles</label>
        <div data-extra-presets className="mt-2 flex flex-wrap gap-2">
          {QTY_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={qty === n}
              onClick={() => { setRaw(String(n)); setNote(false); }}
              className={`h-8 min-w-[42px] rounded-full border px-3 text-ui font-medium tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${qty === n ? 'border-indigo-400 bg-indigo-50 text-indigo-700' : 'border-transparent bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'}`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:gap-4">
         <div className="flex min-w-0 flex-1 items-center gap-4">
          <input
            type="range"
            data-extra-slider
            min={QTY_MIN}
            max={QTY_MAX}
            step={1}
            value={sliderValue}
            onChange={(e) => { setRaw(e.target.value); setNote(false); }}
            aria-label="Number of extra profiles"
            className="qty-slider min-w-0 flex-1"
            style={{ '--fill': `${((sliderValue - QTY_MIN) / (QTY_MAX - QTY_MIN)) * 100}%` }}
          />
          <input
            id="extra-profile-qty"
            data-extra-qty
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={raw}
            onChange={(e) => { setRaw(cleanQuantity(e.target.value)); setNote(false); }}
            aria-invalid={invalid}
            aria-describedby="extra-profile-err"
            className={`h-[44px] w-[92px] shrink-0 rounded-xl border bg-white px-3 text-center tabular-nums text-slate-900 outline-none transition focus:ring-2 ${invalid ? 'border-rose-300 focus:ring-rose-200' : 'border-indigo-100/70 focus:border-indigo-400 focus:ring-indigo-200'}`}
          />
         </div>
         {/* The total, with the sum that makes it, in one box: beside the number box on a wide card, under the slider on a narrow one. */}
         <div className="flex min-h-[76px] min-w-0 flex-col justify-center rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 @2xl:w-[164px] @2xl:shrink-0">
          <p className="text-meta font-medium text-slate-900">Total amount</p>
          <p data-extra-total className="mt-0.5 text-kpi font-bold tabular-nums text-indigo-700">{invalid ? '—' : rupees(qty * price)}</p>
          {!invalid && (
            <p data-extra-summary className="mt-1 whitespace-nowrap text-meta text-slate-900">
              {qty.toLocaleString('en-IN')} × {rupees(price)}
            </p>
          )}
         </div>
        </div>
      </div>

      <p id="extra-profile-err" data-extra-error role="alert" className={`mt-2 text-meta text-rose-600 ${invalid ? '' : 'hidden'}`}>
        Enter a whole number of profiles from 1 to {MAX_EXTRA_PROFILES}.
      </p>

      <button
        type="button"
        data-extra-buy
        disabled={invalid}
        onClick={() => setNote(true)}
        // Same 3D button as "Proceed to Pay" on the Pricing page checkout.
        className={`${PRIMARY_BTN} group mt-4 w-full !gap-1.5 !font-mono !text-ui !font-semibold antialiased !will-change-auto hover:![transform:translateY(-2px)] active:![transform:translateY(2px)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:![transform:none]`}
        style={PRIMARY_BG}
      >
        Buy Extra Profiles
        <ChevronRight className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" strokeWidth={3} aria-hidden="true" />
      </button>
      {note && (
        <p data-extra-note role="status" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-ui text-slate-700">
          <Info className="w-3.5 h-3.5 shrink-0 text-indigo-600" /> Extra profile purchases will be available soon.
        </p>
      )}
    </section>
  );
}
