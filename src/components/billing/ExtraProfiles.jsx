import { useState } from 'react';
import { PlusCircle, Info } from 'lucide-react';
import { DURATION } from '../../pages/pricing/content';

/** Price of one extra profile screening, from the Pricing page's own plan data (Starter ₹15, Growth ₹10). null = not sold. */
export const extraProfilePrice = (planId) => DURATION.plans.find((p) => p.id === planId)?.extraProfile ?? null;

/** Quantity must be a positive whole number, typed as plain digits ("0", "-2", "1.5", "abc" and "" are all invalid). */
export const parseQuantity = (raw) => (/^[1-9]\d{0,6}$/.test(String(raw).trim()) ? Number(String(raw).trim()) : null);

const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

/*
 * "Need More Profile Screenings?" Shown when the plan's included monthly screenings are used up. UI only for now: the
 * button never opens a payment, adds credits or confirms anything. It just says the feature is coming.
 */
export default function ExtraProfiles({ planId, className = '' }) {
  const price = extraProfilePrice(planId);
  const [raw, setRaw] = useState('1');
  const [note, setNote] = useState(false);
  if (price == null) return null;
  const qty = parseQuantity(raw);
  const invalid = qty === null;
  return (
    <section data-extra-profiles className={`rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-4 sm:p-5 ${className}`}>
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-white border border-indigo-100 flex items-center justify-center shrink-0">
          <PlusCircle className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold tracking-tight text-slate-900">Need More Profile Screenings?</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
            You have used all the screenings included in your plan this month. Buy additional screening credits for just {rupees(price)} per profile.
          </p>
        </div>
      </div>

      {/* Three boxes with one shared shape: equal columns, equal height, label on top and value below in each. */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label
          htmlFor="extra-profile-qty"
          className={`flex h-[68px] min-w-0 cursor-text flex-col justify-center rounded-xl border bg-white px-3.5 transition focus-within:ring-2 ${invalid ? 'border-rose-300 focus-within:ring-rose-200' : 'border-indigo-100 focus-within:border-indigo-400 focus-within:ring-indigo-200'}`}
        >
          <span className="text-[11.5px] font-medium text-slate-500">Extra profiles</span>
          <input
            id="extra-profile-qty"
            data-extra-qty
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={raw}
            onChange={(e) => { setRaw(e.target.value); setNote(false); }}
            aria-invalid={invalid}
            aria-describedby="extra-profile-err"
            className="mt-1 block w-full min-w-0 border-0 bg-transparent p-0 text-[16px] font-bold leading-tight tabular-nums text-slate-900 outline-none"
          />
        </label>
        <div className="flex h-[68px] min-w-0 flex-col justify-center rounded-xl border border-indigo-100/70 bg-white px-3.5">
          <p className="text-[11.5px] font-medium text-slate-500">Price per profile</p>
          <p data-extra-unit className="mt-1 text-[16px] font-bold leading-tight tabular-nums text-slate-900">{rupees(price)}</p>
        </div>
        <div className="flex h-[68px] min-w-0 flex-col justify-center rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5">
          <p className="text-[11.5px] font-medium text-indigo-700">Total amount</p>
          <p data-extra-total className="mt-1 text-[16px] font-bold leading-tight tabular-nums text-indigo-700">{invalid ? '—' : rupees(qty * price)}</p>
        </div>
      </div>

      <p id="extra-profile-err" data-extra-error role="alert" className={`mt-2 text-[12px] text-rose-600 ${invalid ? '' : 'hidden'}`}>
        Enter a whole number of profiles, 1 or more.
      </p>
      {!invalid && (
        <p data-extra-summary className="mt-2 text-[12px] text-slate-500">
          {qty.toLocaleString('en-IN')} × {rupees(price)} = <strong className="text-slate-900">{rupees(qty * price)}</strong>
        </p>
      )}

      <button
        type="button"
        data-extra-buy
        disabled={invalid}
        onClick={() => setNote(true)}
        className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[220px] sm:text-sm"
      >
        Buy Extra Profiles
      </button>
      {note && (
        <p data-extra-note role="status" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-[12.5px] text-slate-700">
          <Info className="w-3.5 h-3.5 shrink-0 text-indigo-600" /> Extra profile purchases will be available soon.
        </p>
      )}
    </section>
  );
}
