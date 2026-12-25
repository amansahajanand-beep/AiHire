import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, Sparkles } from 'lucide-react';
import { testPurchaseAddon } from '../../api/billing';
import { ADVANCED, DURATION } from '../../pages/pricing/content';
import { PRIMARY_BG, PRIMARY_BTN } from '../../pages/company/ui';
import { ADDON_DAYS, formatPlanDate } from '../../utils/planDuration';

/*
 * "Your Purchased Add-ons". An add-on is listed only when a paid invoice says it was bought (invoice.advanced === true,
 * with the purchase date in invoice.period_start). Nothing is inferred from the plan name. To support another add-on later, make
 * `addonsFromInvoices` return one more entry shape and add its text to ADDON_CATALOG; the card below is generic.
 */

// Display text for each add-on, taken from the Pricing page's own data (Advanced Intelligence: its last three features,
// because Growth and Enterprise already include 100-Point Evaluation).
const ADDON_CATALOG = {
  'advanced-intelligence': {
    name: ADVANCED.title,
    features: ADVANCED.items.slice(1),
  },
};

// Only Growth includes Candidate Strengths, so for the other plans the add-on lists it too (first, as the buy popup does).
const featuresFor = (meta, planId) => (planId !== 'growth' ? ['Candidate Strengths', ...meta.features] : meta.features);

// Plans that can buy Advanced Intelligence on its own (mirrors ADDON_ONLY_PRICES in backend/app/routers/billing.py).
const STANDALONE_PLANS = ['starter', 'growth', 'enterprise'];
// Enterprise has no duration plan to read the price from (mirrors ADDON_ONLY_PRICES on the server).
const ENTERPRISE_ADDON_PRICE = 499;

/**
 * Confirmation step for buying the add-on on its own. It never touches the plan: the server records an add-on-only invoice.
 * Like the plan checkout, the purchase is a development-only test purchase until the payment gateway exists.
 */
function BuyAddonDialog({ price, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  const pay = async () => {
    if (busy) return;
    if (!import.meta.env.DEV) {
      setError('Online payment is not available yet.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await testPurchaseAddon();
      onDone();
    } catch (e) {
      setError(e.message || 'Could not complete the purchase.');
      setBusy(false);
    }
  };
  return (
    <div data-addon-dialog role="dialog" aria-modal="true" aria-labelledby="buy-addon-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <h3 id="buy-addon-title" className="dialog-title">Buy Advanced Intelligence</h3>
        <p className="mt-1 text-ui text-slate-600">Access for 30 days. It does not renew automatically.</p>
        <dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100 text-ui">
          <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-600">Advanced Intelligence (30 days)</dt><dd className="font-semibold text-slate-900">₹{price.toLocaleString('en-IN')}</dd></div>
          <div className="flex justify-between px-3.5 py-2.5"><dt className="font-semibold text-slate-900">Total</dt><dd className="font-semibold text-slate-900">₹{price.toLocaleString('en-IN')}</dd></div>
        </dl>
        <p className="mt-3 text-meta text-slate-500">This is the add-on only. Your plan, billing cycle and renewal date do not change.</p>
        {error && <p role="alert" className="mt-3 text-meta text-red-600">{error}</p>}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button type="button" data-addon-pay onClick={pay} disabled={busy} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy ? 'Processing...' : 'Proceed to Pay'}</button>
          <button type="button" data-addon-cancel onClick={onClose} disabled={busy} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 px-4 text-ui font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
        </div>
      </div>
    </div>
  );
}

/** Renders nothing when the account has no purchased add-on. */
export default function PurchasedAddons({ addons, planId, ready = true, onPurchased, renewSlot, className = '' }) {
  const [buying, setBuying] = useState(null); // the price being confirmed, or null
  const canBuy = STANDALONE_PLANS.includes(planId);
  const renewalDelayMs = addons?.find((a) => a.id === 'advanced-intelligence' && a.active)?.renewalDelayMs;
  useEffect(() => {
    if (!canBuy || !Number.isFinite(renewalDelayMs) || !onPurchased) return undefined;
    // The timer only refreshes invoice status; only the backend's advanced_active response enables renewal.
    const delay = Math.min(Math.max(renewalDelayMs, 0) + 500, 2_147_000_000);
    const timer = window.setTimeout(onPurchased, delay);
    return () => window.clearTimeout(timer);
  }, [canBuy, renewalDelayMs, onPurchased]);
  const planPrice = planId === 'enterprise' ? ENTERPRISE_ADDON_PRICE : DURATION.plans.find((p) => p.id === planId)?.addOn;
  const list = addons?.length
    ? addons
    : ready && planPrice != null
      ? [{ id: 'advanced-intelligence', price: planPrice, none: true }]
      : [];
  if (!list.length) return null;
  return (
    <div data-purchased-addons className={className}>
      <h3 className="card-title">{list.every((a) => a.none) ? 'Purchase Advanced Intelligence' : 'Your Purchased Add-ons'}</h3>
      <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {list.map((a) => {
          const meta = ADDON_CATALOG[a.id];
          if (!meta) return null;
          return (
            <div key={a.id} id="advanced-intelligence-section" data-addon={a.id} className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-white border border-indigo-100 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-heading font-semibold text-indigo-700">{meta.name}</span>
                    </p>
                    {a.price != null && <p className="mt-0.5 text-meta text-slate-600">{a.none ? 'Add for' : 'Renew for'} <strong className="font-semibold text-slate-900">₹{a.price.toLocaleString('en-IN')}</strong> / 30 days</p>}
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-meta font-semibold ${a.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${a.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  {a.none ? 'Not purchased' : a.active ? 'Active' : 'Expired'}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5">
                {featuresFor(meta, planId).map((f) => (
                  <li key={f} className="flex items-center gap-2 text-ui text-slate-700">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" strokeWidth={2.4} /> {f}
                  </li>
                ))}
              </ul>
              {!a.none && (
                <>
                  <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-indigo-100/70 pt-3 text-meta">
                  <div>
                    <dt className="text-slate-500">Purchased on</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{formatPlanDate(a.start)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{a.active ? 'Expires on' : 'Expired on'}</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{formatPlanDate(a.end)}</dd>
                  </div>
                </dl>
                <p className="mt-2.5 font-mono text-meta text-slate-500">
                  {ADDON_DAYS} days · does not renew automatically · invoice {a.invoice}
                </p>
                </>
              )}
              {/* Renewal sits at the foot of the billing card (renewSlot). */}
              {!a.none ? renewSlot && createPortal(
                <div className="mx-auto mt-4 w-full sm:max-w-xs">
                  <button
                    type="button"
                    data-addon-cta={a.active ? 'renew-disabled' : 'renew'}
                    disabled={a.active || !canBuy || a.price == null}
                    onClick={() => !a.active && canBuy && a.price != null && setBuying(a.price)}
                    className={`${PRIMARY_BTN} group w-full !gap-1.5 !font-mono !text-ui !font-semibold antialiased !will-change-auto disabled:cursor-not-allowed disabled:opacity-50 hover:![transform:translateY(-2px)] active:![transform:translateY(2px)]`}
                    style={PRIMARY_BG}
                  >
                    Renew Advanced Intel
                    <ChevronRight className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" strokeWidth={3} aria-hidden="true" />
                  </button>
                  {a.active && <p className="mt-2 text-center text-meta text-slate-500">Renewal available on {formatPlanDate(a.end)}</p>}
                </div>,
                renewSlot,
              ) : !a.active && canBuy && (
                <button
                  type="button"
                  data-addon-cta="buy"
                  onClick={() => a.price != null && setBuying(a.price)}
                  // Same 3D button as "Proceed to Pay" on the Pricing page checkout.
                  className={`${PRIMARY_BTN} group mt-4 w-full !gap-1.5 !font-mono !text-ui !font-semibold antialiased !will-change-auto hover:![transform:translateY(-2px)] active:![transform:translateY(2px)]`}
                  style={PRIMARY_BG}
                >
                  Buy Now{a.price != null && ` – ₹${a.price.toLocaleString('en-IN')}`}
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" strokeWidth={3} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {buying != null && (
        <BuyAddonDialog price={buying} onClose={() => setBuying(null)} onDone={() => { setBuying(null); onPurchased?.(); }} />
      )}
    </div>
  );
}
