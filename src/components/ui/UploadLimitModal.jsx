import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, X } from 'lucide-react';

/**
 * "Upload Limit Reached" dialog. Purely informational: closing it keeps every uploaded resume and leaves
 * "Start AI Analysis" available. The numbers and plan name come from the page's plan configuration.
 */
export default function UploadLimitModal({ open, count, limit, planName, onClose, title, message, detail, upgrade = false, extra = null, contact = false }) {
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    buttonRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4" onClick={onClose} data-limit-modal>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-limit-title"
        aria-describedby="upload-limit-desc"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[400px] rounded-2xl border border-indigo-100/80 bg-white p-6 text-center shadow-[0_24px_60px_-28px_rgba(31,20,80,0.45)] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          data-modal-close
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          <X className="h-4 w-4" strokeWidth={2} aria-hidden />
        </button>
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 ring-8 ring-indigo-50/60">
          <AlertCircle className="h-7 w-7 text-indigo-600" strokeWidth={1.8} aria-hidden />
        </div>
        <h2 id="upload-limit-title" className="dialog-title">{title || 'Upload Limit Reached'}</h2>
        <p data-limit-count className="mt-3 text-kpi font-bold tabular-nums text-indigo-600">
          {count} <span className="text-slate-300">/</span> {limit}
        </p>
        <div id="upload-limit-desc">
          <p className="mt-4 text-ui text-slate-700">
            {message || `You've reached your ${planName} Plan limit of ${limit} resumes per screening batch.`}
          </p>
          <p className="mt-1.5 text-ui text-slate-500">{detail || `All ${limit} resume upload slots have been used.`}</p>
        </div>
        {extra && (
          <Link
            to={extra.to}
            state={extra.state}
            data-modal-extra
            className="btn-3d btn-primary-3d mt-6 flex h-11 w-full items-center justify-center rounded-xl text-ui font-semibold text-white"
            style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
          >
            Purchase Extra Profiles
          </Link>
        )}
        {upgrade && (
          <Link
            to="/pricing"
            data-modal-upgrade
            className={extra
              ? 'mt-2 flex h-11 w-full items-center justify-center rounded-xl border border-indigo-200 bg-white text-ui font-semibold text-indigo-700 transition hover:bg-indigo-50'
              : 'btn-3d btn-primary-3d mt-6 flex h-11 w-full items-center justify-center rounded-xl text-ui font-semibold text-white'}
            style={extra ? undefined : { background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
          >
            Upgrade Plan
          </Link>
        )}
        {/* For a plan with nothing above it: Contact Us takes the place of "Got it" (the close button and Esc still close). */}
        {contact ? (
          <Link
            ref={buttonRef}
            to="/contact-us"
            data-modal-contact
            className="btn-3d btn-primary-3d mt-6 flex h-11 w-full items-center justify-center rounded-xl text-ui font-semibold text-white"
            style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
          >
            Contact Us
          </Link>
        ) : <button
          ref={buttonRef}
          type="button"
          onClick={onClose}
          className={(upgrade || extra) ? 'mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white text-ui font-semibold text-slate-700 shadow-[0_1px_2px_rgba(18,18,28,0.06)] transition hover:border-slate-300 hover:bg-slate-50' : 'btn-3d btn-primary-3d mt-6 h-11 w-full rounded-xl text-ui font-semibold text-white'}
          style={(upgrade || extra) ? undefined : { background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
        >
          Got it
        </button>}
      </div>
    </div>
  );
}
