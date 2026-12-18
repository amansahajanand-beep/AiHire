import { useEffect, useRef } from 'react';
import { AlertCircle, SlidersHorizontal, X } from 'lucide-react';
import { iconMap, tileTone, agentDescriptions } from './AutomationAgentCard';

/**
 * "Configure" panel for one automation agent. It says which agent it is, and offers the one setting that is real today:
 * the agent's ON/OFF choice, saved to the signed-in account. Nothing else is adjustable yet, so the rest says so
 * instead of showing controls that would do nothing. A saved choice is a preference; it does not run or stop anything.
 * Bottom sheet on phones, centred dialog from `sm` up.
 */
export default function AgentConfigModal({ agent, status, saving = false, disabled = false, error = '', onStatusChange, onClose }) {
  const closeRef = useRef(null);
  const opener = useRef(typeof document !== 'undefined' ? document.activeElement : null);

  useEffect(() => {
    const from = opener.current;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (from && typeof from.focus === 'function' && document.contains(from)) from.focus(); // back to the Configure button
    };
  }, [onClose]);

  const Icon = iconMap[agent.icon] || SlidersHorizontal;
  const description = agentDescriptions[agent.name] || agent.description;
  const isOn = status === 'Active';
  const locked = disabled || saving;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:px-4" onClick={onClose} data-agent-config>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-config-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-slate-200/80 bg-white p-5 shadow-[0_24px_60px_-28px_rgba(31,20,80,0.45)] sm:max-w-[460px] sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tileTone[agent.icon] || tileTone.Sparkles}`}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-slate-500!">CONFIGURE</p>
            <h2 id="agent-config-title" className="mt-1 dialog-title">{agent.name}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <p className="mt-3 text-ui text-slate-600">{description}</p>

        <div className="mt-5 rounded-xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-ui font-semibold text-slate-900">Agent status</p>
              <p className="mt-0.5 text-meta text-slate-500" aria-live="polite">
                {saving ? 'Saving…' : isOn ? 'Active' : 'Inactive'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isOn}
              aria-busy={saving}
              disabled={locked}
              aria-label={`${isOn ? 'Deactivate' : 'Activate'} ${agent.name}`}
              onClick={() => onStatusChange(isOn ? 'Available' : 'Active')}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] disabled:cursor-not-allowed ${isOn ? 'bg-indigo-600' : 'bg-slate-300'} ${locked ? 'opacity-60' : ''}`}
            >
              <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${isOn ? 'translate-x-4' : ''}`} />
            </button>
          </div>
          <p className="mt-3 border-t border-slate-100 pt-3 text-meta text-slate-500">
            Saved to your account only. It records your choice; it doesn’t start or stop any processing on its own.
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-meta text-red-800">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <p>{error}</p>
          </div>
        )}

        <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4 text-center" data-config-coming-soon>
          <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-400 shadow-[0_1px_2px_rgba(18,18,28,0.06)]">
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.8} aria-hidden />
          </span>
          <p className="mt-2.5 text-ui font-semibold text-slate-900">Configuration coming soon</p>
          <p className="mt-1 text-meta text-slate-500">
            This agent has no other adjustable options yet. They’ll appear here once they can actually change how it works.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-3d btn-primary-3d mt-5 h-11 w-full rounded-xl text-ui font-semibold text-white"
          style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
        >
          Done
        </button>
      </div>
    </div>
  );
}
