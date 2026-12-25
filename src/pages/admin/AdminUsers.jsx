import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Users, ArrowUpDown } from 'lucide-react';
import { fetchAdminUsers } from '../../api/admin';
import FilterDropdown from '../../components/ui/FilterDropdown';
import SearchInput from '../../components/ui/SearchInput';
import PeriodTabs from '../../components/dashboard/PeriodTabs';
import { ErrorBox, PageHeader, Pager, PlanBadge, StateBadge, VerifiedBadge, cardCls, fmtDate } from '../../components/admin/adminUi';

const PAGE_SIZE = 20;
const PLANS = [['all', 'All users'], ['free', 'Free'], ['starter', 'Starter'], ['growth', 'Growth'], ['enterprise', 'Enterprise']];
const STATUSES = [['all', 'Any subscription'], ['active', 'Active subscriptions'], ['cancelled', 'Cancelled subscriptions'], ['expired', 'Expired subscriptions'], ['inactive', 'Other inactive']];
const ACCOUNTS = [['all', 'All accounts'], ['verified', 'Verified'], ['unverified', 'Unverified']];
const TYPES = [['all', 'Owners and members'], ['member', 'Workspace members'], ['owner', 'Account owners']];
const pick = (v, list, d) => (list.some(([k]) => k === v) ? v : d);
const selectCls = 'h-10 rounded-xl border border-slate-200 bg-white px-3 text-ui text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';

export default function AdminUsers() {
  const [params, setParams] = useSearchParams();
  const plan = pick(params.get('plan'), PLANS, 'all');
  const status = pick(params.get('status'), STATUSES, 'all');
  const account = pick(params.get('account'), ACCOUNTS, 'all');
  const accountType = pick(params.get('type'), TYPES, 'all');
  const sort = params.get('sort') === 'name' ? 'name' : 'created_at';
  const order = params.get('order') === 'asc' ? 'asc' : 'desc';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const q = params.get('q') || '';

  const [text, setText] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const update = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => { if (v === '' || v === 'all' || v == null) next.delete(k); else next.set(k, String(v)); });
      if (!('page' in patch)) next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  // `committed` is the search text last written to the URL. If the URL's q differs (Back/Forward, a shared link), the URL wins and the box follows it.
  const committed = useRef(q);
  useEffect(() => {
    if (q !== committed.current) { committed.current = q; setText(q); }
  }, [q]);
  useEffect(() => {
    if (text.trim() === committed.current) return undefined;
    const t = setTimeout(() => { committed.current = text.trim(); update({ q: committed.current }); }, 350);
    return () => clearTimeout(t);
  }, [text, update]);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    fetchAdminUsers({ q, plan, status, account, accountType, sort, order, page, pageSize: PAGE_SIZE })
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e?.message || 'Could not load users.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, plan, status, account, accountType, sort, order, page, attempt]);

  // A saved link or a shrinking result set can leave the page number past the end: go to the last page instead of showing an empty one.
  useEffect(() => {
    if (data && data.pages >= 1 && page > data.pages) update({ page: data.pages });
  }, [data, page, update]);

  const toggleSort = (key) => update(sort === key ? { sort: key, order: order === 'asc' ? 'desc' : 'asc' } : { sort: key, order: key === 'name' ? 'asc' : 'desc' });
  const filtered = useMemo(() => Boolean(q || plan !== 'all' || status !== 'all' || account !== 'all' || accountType !== 'all'), [q, plan, status, account, accountType]);
  const sortBtn = (key, label) => (
    <button type="button" onClick={() => toggleSort(key)} className="inline-flex items-center gap-1 font-semibold hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded">
      {label}<ArrowUpDown className={`h-3 w-3 ${sort === key ? 'text-indigo-600' : 'text-slate-400'}`} aria-hidden="true" />
    </button>
  );
  const ariaSort = (key) => (sort === key ? (order === 'asc' ? 'ascending' : 'descending') : 'none');

  return (
    <>
      <PageHeader icon={Users} title="Users" subtitle="Every registered account, with its plan and subscription status." />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput role="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name, email or company" aria-label="Search users" maxLength={100} className="min-w-[220px] flex-1 sm:max-w-sm" />
        <FilterDropdown aria-label="Plan" value={plan} onChange={(v) => update({ plan: v })} options={PLANS.map(([k, l]) => ({ value: k, label: l }))} className="w-[170px]" />
        <FilterDropdown aria-label="Subscription status" value={status} onChange={(v) => update({ status: v })} options={STATUSES.map(([k, l]) => ({ value: k, label: l }))} className="w-[170px]" />
        <FilterDropdown aria-label="Account" value={account} onChange={(v) => update({ account: v })} options={ACCOUNTS.map(([k, l]) => ({ value: k, label: l }))} className="w-[170px]" />
        <FilterDropdown aria-label="Account type" value={accountType} onChange={(v) => update({ type: v })} options={TYPES.map(([k, l]) => ({ value: k, label: l }))} className="w-[170px]" />
        {filtered && <button type="button" onClick={() => { setText(''); setParams({}, { replace: true }); }} className="h-[38px] rounded-xl px-3 text-ui font-medium text-indigo-700 hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">Clear filters</button>}
      </div>

      {error && <ErrorBox message={error} onRetry={() => setAttempt((n) => n + 1)} />}
      {!error && (
        <div className={`${cardCls} overflow-hidden`} aria-busy={loading}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-ui">
              <thead>
                <tr className="border-b border-slate-200">
                  <th scope="col" aria-sort={ariaSort('name')} className="px-4 py-3">{sortBtn('name', 'User')}</th>
                  <th scope="col" className="px-4 py-3">Phone</th>
                  <th scope="col" className="px-4 py-3">Plan</th>
                  <th scope="col" className="px-4 py-3">Subscription</th>
                  <th scope="col" className="px-4 py-3">Start</th>
                  <th scope="col" className="px-4 py-3">Expiry</th>
                  <th scope="col" className="px-4 py-3">Account</th>
                  <th scope="col" aria-sort={ariaSort('created_at')} className="px-4 py-3">{sortBtn('created_at', 'Registered')}</th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-50' : ''}>
                {!data && loading && Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100"><td colSpan={8} className="px-4 py-4"><div className="skeleton h-5 w-full" /></td></tr>
                ))}
                {data?.items.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link to={`/admin/users/${u.id}`} className="font-medium text-slate-900 hover:text-indigo-700 focus:outline-none focus-visible:underline">{u.name}</Link>
                      <p className="text-meta text-slate-500">{u.email}</p>
                      {u.account_type === 'Member' && <p className="text-meta text-slate-500">Member of {u.workspace_owner_name}</p>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-700">{u.phone || '—'}</td>
                    <td className="px-4 py-3"><PlanBadge plan={u.plan} planKey={u.plan_key} />{u.stored_plan && <p className="mt-0.5 text-meta text-slate-500">Stored as "{u.stored_plan}"</p>}</td>
                    <td className="px-4 py-3"><StateBadge state={u.subscription_state} planKey={u.plan_key} /></td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">{fmtDate(u.subscription_start)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">{fmtDate(u.subscription_end)}</td>
                    <td className="px-4 py-3"><VerifiedBadge status={u.account_status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">{fmtDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data && data.items.length === 0 && (
            <p className="px-4 py-12 text-center text-ui text-slate-600">{filtered ? 'No users match these filters.' : 'No users yet.'}</p>
          )}
          {data && <Pager page={data.page} pages={data.pages} total={data.total} pageSize={PAGE_SIZE} onPage={(p) => update({ page: p })} />}
        </div>
      )}
    </>
  );
}
