import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { History } from 'lucide-react';
import { fetchAdminSessions } from '../../api/admin';
import FilterDropdown from '../../components/ui/FilterDropdown';
import SearchInput from '../../components/ui/SearchInput';
import PeriodTabs from '../../components/dashboard/PeriodTabs';
import { ErrorBox, PageHeader, Pager, SESSION_NOTE, SessionBadge, cardCls, fmtDate, fmtTime, logoutText, sessionDuration } from '../../components/admin/adminUi';

const PAGE_SIZE = 20;
const STATUSES = [['all', 'All'], ['active_now', 'Active now'], ['idle', 'Idle'], ['active', 'Signed in'], ['completed', 'Logged out'], ['expired', 'Expired']];
const SORTS = [['login:desc', 'Login: newest'], ['login:asc', 'Login: oldest'], ['activity:desc', 'Last activity: newest'], ['activity:asc', 'Last activity: oldest'], ['duration:desc', 'Duration: longest'], ['duration:asc', 'Duration: shortest']];
const pick = (v, list, d) => (list.some(([k]) => k === v) ? v : d);
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const inputCls = 'h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-ui text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';

export default function AdminSessions() {
  const [params, setParams] = useSearchParams();
  const status = pick(params.get('status'), STATUSES, 'all');
  const q = params.get('q') || '';
  const userId = (params.get('user_id') || '').slice(0, 36);
  const from = isDay(params.get('date_from')) ? params.get('date_from') : '';
  const to = isDay(params.get('date_to')) ? params.get('date_to') : '';
  const sortKey = pick(`${params.get('sort') || 'login'}:${params.get('order') || 'desc'}`, SORTS, 'login:desc');
  const [sort, order] = sortKey.split(':');
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [text, setText] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const go = useCallback((patch) => setParams((prev) => {
    const n = new URLSearchParams(prev);
    Object.entries(patch).forEach(([k, v]) => { if (v === '' || v === 'all' || v == null) n.delete(k); else n.set(k, String(v)); });
    if (!('page' in patch)) n.delete('page');
    return n;
  }, { replace: true }), [setParams]);

  const committed = useRef(q);
  useEffect(() => { if (q !== committed.current) { committed.current = q; setText(q); } }, [q]);
  useEffect(() => {
    if (text.trim() === committed.current) return undefined;
    const t = setTimeout(() => { committed.current = text.trim(); go({ q: committed.current }); }, 350);
    return () => clearTimeout(t);
  }, [text, go]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    fetchAdminSessions({ q, userId, status, dateFrom: from, dateTo: to, sort, order, page, pageSize: PAGE_SIZE })
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e?.message || 'Could not load login activity.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, userId, status, from, to, sort, order, page, attempt]);

  useEffect(() => { if (data && data.pages >= 1 && page > data.pages) go({ page: data.pages }); }, [data, page, go]);

  const filtered = Boolean(q || userId || from || to || status !== 'all');
  const first = data?.items[0];

  return (
    <>
      <PageHeader icon={History} title="Login Activity" subtitle="Every sign-in to HireScop since tracking started, and how each one ended." />
      {data && (
        <p className="-mt-3 mb-4 text-meta text-slate-500">
          {data.tracking_started_at ? `Tracking started on ${fmtDate(data.tracking_started_at)}; earlier sessions were not recorded.` : 'No sign-ins have been recorded yet; earlier sessions were not recorded.'}
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchInput role="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name or email" aria-label="Search login activity" maxLength={100} className="min-w-[220px] flex-1 sm:max-w-sm" />
        <label className="flex flex-col text-meta text-slate-500">From (UTC date)
          <input type="date" value={from} max={to || undefined} onChange={(e) => go({ date_from: e.target.value })} className={`${inputCls} mt-1 text-slate-800`} />
        </label>
        <label className="flex flex-col text-meta text-slate-500">To (UTC date)
          <input type="date" value={to} min={from || undefined} onChange={(e) => go({ date_to: e.target.value })} className={`${inputCls} mt-1 text-slate-800`} />
        </label>
        <FilterDropdown aria-label="Sort" value={sortKey} onChange={(v) => { const [s, o] = v.split(':'); go({ sort: s === 'login' && o === 'desc' ? '' : s, order: s === 'login' && o === 'desc' ? '' : o }); }} options={SORTS.map(([k, l]) => ({ value: k, label: l }))} className="w-[200px]" />
        {filtered && <button type="button" onClick={() => { setText(''); setParams({}, { replace: true }); }} className="h-[38px] rounded-xl px-3 text-ui font-medium text-indigo-700 hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">Clear filters</button>}
      </div>
      <p className="mb-2 text-meta text-slate-500">"Active now" = last heard from within 15 minutes. "Idle" = still signed in (the login has not expired) but quiet for longer. A valid login alone does not mean the person is using the app.</p>
      <div className="mb-4"><PeriodTabs label="Session status" idPrefix="statuses" value={status} onChange={(k) => go({ status: k })} options={STATUSES.map(([k, l]) => ({ id: k, label: l }))} /></div>
      {userId && (
        <p className="mb-4 text-ui text-slate-700">
          Showing one user{first ? `: ${first.name} (${first.email})` : ''}. <button type="button" onClick={() => go({ user_id: '' })} className="font-medium text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded">Show everyone</button>
        </p>
      )}

      {error && <ErrorBox message={error} onRetry={() => setAttempt((n) => n + 1)} />}
      {!error && (
        <div className={`${cardCls} overflow-hidden`} aria-busy={loading}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-ui">
              <thead><tr className="border-b border-slate-200">
                {['User', 'Login', 'Last activity', 'Logout', 'Duration', 'Browser / OS', 'Status'].map((h) => <th key={h} scope="col" className="px-3 py-3">{h}</th>)}
              </tr></thead>
              <tbody className={loading ? 'opacity-50' : ''}>
                {!data && loading && Array.from({ length: 8 }).map((_, i) => <tr key={i} className="border-b border-slate-100"><td colSpan={7} className="px-4 py-4"><div className="skeleton h-5 w-full" /></td></tr>)}
                {data?.items.map((s) => (
                  <tr key={s.ref} className="border-b border-slate-100 hover:bg-slate-50/70">
                    <td className="px-3 py-3"><Link to={`/admin/users/${s.user_id}`} className="font-medium text-slate-900 hover:text-indigo-700 focus:outline-none focus-visible:underline">{s.name}</Link><p className="text-meta text-slate-500">{s.email}</p></td>
                    <td className="px-3 py-3 whitespace-nowrap">{fmtDate(s.login_at)}<p className="text-meta text-slate-500">{fmtTime(s.login_at)}</p></td>
                    <td className="px-3 py-3 whitespace-nowrap">{fmtDate(s.last_seen_at)}<p className="text-meta text-slate-500">{fmtTime(s.last_seen_at)}</p></td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {s.status === 'active' ? <span className="text-slate-500">Still signed in</span> : logoutText(s)}
                      {s.status === 'expired' && <p className="text-meta text-slate-500">Login expired {fmtDate(s.expired_at)}, {fmtTime(s.expired_at)}</p>}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{sessionDuration(s)}</td>
                    <td className="px-3 py-3">{s.browser}<p className="text-meta text-slate-500">{s.os}</p></td>
                    <td className="px-3 py-3"><SessionBadge status={s.status} presence={s.presence} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data && data.items.length === 0 && <p className="px-4 py-12 text-center text-ui text-slate-600">{filtered ? 'No sign-ins match these filters.' : 'No sign-ins have been recorded yet.'}</p>}
          {data && <Pager page={data.page} pages={data.pages} total={data.total} pageSize={PAGE_SIZE} onPage={(p) => go({ page: p })} />}
        </div>
      )}
      <p className="mt-4 max-w-4xl text-meta text-slate-500">Times are shown in your time zone; the date filters use UTC days. {SESSION_NOTE}</p>
    </>
  );
}
