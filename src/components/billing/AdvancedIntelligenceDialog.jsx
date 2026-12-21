import { useEffect, useState } from 'react';
import { Check, ChevronRight, Crown, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ADVANCED, PLANS } from '../../pages/pricing/content';
import { PRIMARY_BG, PRIMARY_BTN } from '../../pages/company/ui';

// What each plan pays for the add-on, exactly as the Pricing page words it ("Add for ₹199 / month", "... by volume").
const priceFor = (planId) => PLANS.find((p) => p.id === planId)?.advanced?.price;
const planNameFor = (planId) => PLANS.find((p) => p.id === planId)?.name || 'current';

/**
 * Popup opened from the Advanced Intelligence prompt on the candidate actions (Growth and Enterprise accounts without
 * the add-on). "Proceed to pay" has nothing to charge from here yet and says so, the same message the Settings buy
 * dialog gives when online payment is not enabled. Wire the real payment call into `proceed` when checkout exists here.
 */
export default function AdvancedIntelligenceDialog({ onClose, planId = 'enterprise', message }) {
  const navigate = useNavigate();
  const price = priceFor(planId);
  const planName = planNameFor(planId);
  const isFree = planId === 'free'; // Free has no add-on price and cannot buy it: it is pointed to the paid plans instead
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const proceed = () => setNotice('Online payment is not available yet.');

  return (
    <div
      data-advanced-dialog
      role="dialog"
      aria-modal="true"
      aria-labelledby="advanced-dialog-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span role="img" aria-label="Premium" title="Premium" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <Crown className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
            </span>
            <h3 id="advanced-dialog-title" className="dialog-title">{isFree ? 'Upgrade your plan' : `Buy ${ADVANCED.title}`}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="-mr-2 -mt-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 text-ui text-slate-600">{isFree ? (message || 'Upgrade to a paid plan to unlock deeper candidate reports.') : `Add deeper candidate reports to your ${planName} plan.`}</p>
        <ul className="mt-4 space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-ui text-slate-800">
          {/* Starter does not include 100-Point Evaluation, so for Starter it is listed too, on the last line. Other plans list the other three. */}
          {(planId === 'starter' ? [...ADVANCED.items.slice(1), ADVANCED.items[0]] : ADVANCED.items.slice(1)).map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        {price && <p className="mt-3 text-ui font-semibold text-slate-900">{price}</p>}
        {!isFree && planId !== 'starter' && <p className="mt-1 text-meta text-slate-500">100-Point Evaluation is already included in {planName}.</p>}
        {notice && <p role="alert" className="mt-3 text-meta text-red-600">{notice}</p>}
        <div className="mt-5">
          {isFree ? (
            // A button that navigates (not a link) so the browser does not show the page URL in its status bar on hover.
            <button
              type="button"
              autoFocus
              onClick={() => { onClose(); navigate('/pricing'); }}
              // Same 3D button as "Proceed to Pay" below and on the Pricing page checkout.
              className={`${PRIMARY_BTN} group w-full !gap-1.5 !font-mono !text-ui !font-semibold antialiased !will-change-auto hover:![transform:translateY(-2px)] active:![transform:translateY(2px)]`}
              style={PRIMARY_BG}
            >
              Upgrade Plan
              <ChevronRight className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" strokeWidth={3} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              autoFocus
              onClick={proceed}
              // Same 3D "Proceed to Pay >" button as the Pricing page checkout.
              className={`${PRIMARY_BTN} group w-full !gap-1.5 !font-mono !text-ui !font-semibold antialiased !will-change-auto hover:![transform:translateY(-2px)] active:![transform:translateY(2px)]`}
              style={PRIMARY_BG}
            >
              Proceed to Pay
              <ChevronRight className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" strokeWidth={3} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
