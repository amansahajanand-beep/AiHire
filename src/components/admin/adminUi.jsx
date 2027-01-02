import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { parseServerDate } from '../../utils/helpers';
import Badge from '../ui/Badge';

/* Small pieces shared by the Admin Panel pages. */

export const PLAN_STYLES = {
  free: 'bg-slate-100 text-slate-700 border-slate-200',
  starter: 'bg-sky-50 text-sky-700 border-sky-200',
  growth: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  enterprise: 'bg-violet-100 text-violet-800 border-violet-200',
};

const STATE_STYLES = {
  active: ['Active', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
  expired: ['Expired', 'bg-slate-100 text-slate-700 border-slate-300'],
  cancelled: ['Cancelled', 'bg-red-50 text-red-700 border-red-200'],
  inactive: ['Inactive', 'bg-slate-100 text-slate-700 border-slate-300'],
};

// The shared Badge supplies the shape (px-2.5 py-0.5 rounded-md text-meta font-medium border); this only stops wrapping.
const pill = 'whitespace-nowrap';

export function PlanBadge({ plan, planKey }) {
  return <Badge className={`${pill} ${PLAN_STYLES[planKey] || PLAN_STYLES.free}`}>{plan}</Badge>;
}

/** Subscription state. Free accounts have no subscription, so they show a plain dash instead of a status. */
export function StateBadge({ state, planKey }) {
  if (planKey === 'free') return <span className="text-slate-500">No subscription</span>;
  const [label, cls] = STATE_STYLES[state] || STATE_STYLES.inactive;
  return <Badge className={`${pill} ${cls}`}>{label}</Badge>;
}

export function VerifiedBadge({ status }) {
  const ok = status === 'Verified';
  return <Badge className={`${pill} ${ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-300'}`}>{status}</Badge>;
}

export function PostStatusBadge({ status }) {
  const live = status === 'published';
  return <Badge className={`${pill} ${live ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-300'}`}>{live ? 'Published' : 'Draft'}</Badge>;
}

export function fmtDate(value) {
  if (!value) return '-';
  const d = parseServerDate(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateTime(value) {
  if (!value) return '-';
  const d = parseServerDate(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Same header as the Dashboard: a violet tag with the section icon, the date in the mono eyebrow style, the title and the subtitle.
export function PageHeader({ title, subtitle, icon: Icon, tag, children }) {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 text-meta font-medium text-indigo-700">
            {Icon && <Icon className="h-3 w-3" aria-hidden="true" />} {tag || title}
          </span>
          <p className="eyebrow">{today.replace(/,? /, ' · ').toUpperCase()}</p>
        </div>
        <h1 className="font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-ui text-red-800">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{message || 'Something went wrong.'}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-ui font-medium text-red-800 hover:bg-red-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
          Try again
        </button>
      )}
    </div>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-ui text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
      {label}
    </div>
  );
}

export function Pager({ page, pages, total, pageSize, onPage }) {
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn = 'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-ui text-slate-600">
      <span>Showing {from}-{to} of {total}</span>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        <span className="min-w-[5.5rem] text-center">Page {page} of {pages}</span>
        <button type="button" className={btn} onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

// Exactly the shared Card look (components/ui/Card.jsx), for pages that need the class on a table wrapper.
export const cardCls = 'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)]';

export function fmtTime(value) {
  if (!value) return '-';
  const d = parseServerDate(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** 5400 -> "1h 30m"; 45 -> "45s". */
export function fmtDuration(seconds) {
  if (seconds == null) return '-';
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60 ? `${s % 60}s` : ''}`.trim();
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

const SESSION_STYLES = {
  active: ['Active', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
  completed: ['Logged out', 'bg-indigo-50 text-indigo-700 border-indigo-200'],
  expired: ['Expired', 'bg-slate-100 text-slate-700 border-slate-300'],
};

export function SessionBadge({ status, presence }) {
  const [label, cls] = SESSION_STYLES[status] || SESSION_STYLES.expired;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Badge className={`${pill} ${cls}`}>{label}</Badge>
      {status === 'active' && presence && (
        <span className={`text-meta font-medium ${presence === 'active_now' ? 'text-emerald-700' : 'text-slate-500'}`}>{presence === 'active_now' ? 'Active now' : 'Idle'}</span>
      )}
    </span>
  );
}

/** Logout column text: a recorded sign-out, "Unknown" when the login just lapsed, or nothing while it is still open. */
export function logoutText(s) {
  if (s.status === 'completed') return `${fmtDate(s.logout_at)}, ${fmtTime(s.logout_at)}`;
  if (s.status === 'expired') return 'Unknown';
  return null;
}

export const HOW_ENDED = { manual: 'Signed out', expiry: 'Login expired (no sign-out recorded)' };

/** The two time columns and the duration of one login, shared by the Login Activity table and a user's Login History. */
export function sessionDuration(s) {
  if (s.status === 'active') return `${fmtDuration(s.duration_seconds)} so far`;
  if (s.duration_seconds == null) return 'Unknown';
  return fmtDuration(s.duration_seconds);
}

export const SESSION_NOTE = 'Active: the login is still valid; "Active now" means it was heard from in the last 15 minutes, "Idle" means signed in but quiet for longer. Logged out: the person signed out. Expired: the login lapsed without a recorded sign-out, so the logout time and duration are unknown. Closing the browser or losing internet is not a sign-out.';
