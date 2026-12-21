import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { fetchAdminUsers } from '../../api/admin';
import FilterDropdown from '../../components/ui/FilterDropdown';
import SearchInput from '../../components/ui/SearchInput';
import PeriodTabs from '../../components/dashboard/PeriodTabs';
import { ErrorBox, PageHeader, Pager, PlanBadge, StateBadge, cardCls, fmtDate } from '../../components/admin/adminUi';

const PAGE_SIZE = 20;
const TABS = [['all', 'All'], ['active', 'Active'], ['cancelled', 'Cancelled'], ['expired', 'Expired']];
const PLANS = [['paid', 'All paid plans'], ['starter', 'Starter'], ['growth', 'Growth'], ['enterprise', 'Enterprise']];
const SORTS = [['created_at:desc', 'Newest registered'], ['created_at:asc', 'Oldest registered'], ['name:asc', 'Name A to Z'], ['name:desc', 'Name Z to A']];
const pick = (v, list, d) => (list.some(([k]) => k === v) ? v : d);
const selectCls = 'h-10 rounded-xl border border-slate-200 bg-white px-3 text-ui text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';

/* Read-only list of paid subscriptions. Payment status is deliberately not shown: invoices are written by a development-only
   test purchase route (there is no payment gateway), so they are not proof that money was received. */
export default function AdminSubscriptions() {
  const [params, setParams] = useSearchParams();
  const status = pick(params.get('status'), TABS, 'all');
  const plan = pick(params.get('plan'), PLANS, 'paid');
  const sortKey = pick(`${params.get('sort') || 'created_at'}:${params.get('order') || 'desc'}`, SORTS, 'created_at:desc');
  const [sort, order] = sortKey.split(':');
  const page = Math.max(1, Number(params.get('page')) || 1);
  const q = params.get('q') || '';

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
  useEffect(() => {
    if (q !== committed.current) { committed.current = q; setText(q); }
  }, [q]);
  useEffect(() => {
    if (text.trim() === committed.current) return undefined;
    const t = setTimeout(() => { committed.current = text.trim(); go({ q: committed.current }); }, 350);
    return () => clearTimeout(t);
  }, [text, go]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    fetchAdminUsers({ q, plan, status, sort, order, page, pageSize: PAGE_SIZE })
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e?.message || 'Could not load subscriptions.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, plan, status, sort, order, page, attempt]);

  useEffect(() => {
    if (data && data.pages >= 1 && page > data.pages) go({ page: data.pages });
  }, [data, page, go]);

  const filtered = Boolean(q || plan !== 'paid' || status !== 'all');

  return (
    <>
      <PageHeader icon={CreditCard} title="Subscriptions" subtitle="Accounts on a paid plan: Starter, Growth and Enterprise." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput role="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name or email" aria-label="Search subscriptions" maxLength={100} className="min-w-[220px] flex-1 sm:max-w-sm" />
        <FilterDropdown aria-label="Plan" value={plan} onChange={(v) => go({ plan: v === 'paid' ? '' : v })} options={PLANS.map(([k, l]) => ({ value: k, label: l }))} className="w-[170px]" />
        <FilterDropdown aria-label="Sort" value={sortKey} onChange={(v) => { const [s, o] = v.split(':'); go({ sort: s === 'created_at' && o === 'desc' ? '' : s, order: s === 'created_at' && o === 'desc' ? '' : o }); }} options={SORTS.map(([k, l]) => ({ value: k, label: l }))} className="w-[200px]" />
        {filtered && <button type="button" onClick={() => { setText(''); setParams({}, { replace: true }); }} className="h-[38px] rounded-xl px-3 text-ui font-medium text-indigo-700 hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">Clear filters</button>}
      </div>
      <div className="mb-4"><PeriodTabs label="Subscription status" idPrefix="tabs" value={status} onChange={(k) => go({ status: k })} options={TABS.map(([k, l]) => ({ id: k, label: l }))} /></div>
      {error && <ErrorBox message={error} onRetry={() => setAttempt((n) => n + 1)} />}
      {!error && (
        <div className={`${cardCls} overflow-hidden`} aria-busy={loading}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-ui">
              <thead><tr className="border-b border-slate-200">
                {['Name', 'Email', 'Plan', 'Status', 'Start date', 'Expiry date'].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}
              </tr></thead>
              <tbody className={loading ? 'opacity-50' : ''}>
                {!data && loading && Array.from({ length: 6 }).map((_, i) => <tr key={i} className="border-b border-slate-100"><td colSpan={6} className="px-4 py-4"><div className="skeleton h-5 w-full" /></td></tr>)}
                {data?.items.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                    <td className="px-4 py-3"><Link to={`/admin/users/${u.id}`} className="font-medium text-slate-900 hover:text-indigo-700 focus:outline-none focus-visible:underline">{u.name}</Link></td>
                    <td className="px-4 py-3 text-slate-700">{u.email}</td>
                    <td className="px-4 py-3"><PlanBadge plan={u.plan} planKey={u.plan_key} /></td>
                    <td className="px-4 py-3"><StateBadge state={u.subscription_state} planKey={u.plan_key} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(u.subscription_start)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(u.subscription_end)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data && data.items.length === 0 && <p className="px-4 py-12 text-center text-ui text-slate-600">{filtered ? 'No subscriptions match these filters.' : 'No paid subscriptions yet.'}</p>}
          {data && <Pager page={data.page} pages={data.pages} total={data.total} pageSize={PAGE_SIZE} onPage={(p) => go({ page: p })} />}
        </div>
      )}
    </>
  );
}
