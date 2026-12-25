import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Users } from 'lucide-react';
import { createEnterpriseInvoice, fetchAdminUser } from '../../api/admin';
import { ErrorBox, HOW_ENDED, PageHeader, PlanBadge, SESSION_NOTE, SessionBadge, Spinner, StateBadge, VerifiedBadge, cardCls, fmtDate, fmtDateTime, fmtTime, logoutText, sessionDuration } from '../../components/admin/adminUi';

function Rows({ rows }) {
  return (
    <dl className="mt-3 divide-y divide-slate-100">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-1 gap-0.5 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-3">
          <dt className="text-ui text-slate-500">{k}</dt>
          <dd className="min-w-0 break-words text-ui text-slate-900">{v ?? '-'}</dd>
        </div>
      ))}
    </dl>
  );
}
const Card = ({ title, children }) => <section className={`${cardCls} min-w-0 p-5`}><h2 className="card-title">{title}</h2>{children}</section>;
const lim = (v) => (v == null ? 'Unlimited' : v);

const inputCls = 'mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-ui text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200';
const todayInput = () => { const n = new Date(); return new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/** Enterprise has no online checkout: after the customer has paid, the agreed amount and period are recorded here. */
function EnterpriseInvoiceCard({ userId, name, onCreated }) {
  const [amount, setAmount] = useState('');
  const [months, setMonths] = useState('12');
  const [start, setStart] = useState(todayInput);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const whole = (v) => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
  const rupees = whole(amount);
  const count = whole(months);

  const change = (set) => (e) => { set(e.target.value); setConfirming(false); setError(''); };
  const review = (e) => {
    e.preventDefault();
    if (!(rupees >= 1 && rupees <= 100000000)) return setError('Enter the amount in whole rupees, for example 25000.');
    if (!(count >= 1 && count <= 36)) return setError('Months must be from 1 to 36.');
    if (!start) return setError('Choose the start date.');
    setError('');
    return setConfirming(true);
  };
  const create = async () => {
    setBusy(true);
    setError('');
    try {
      await createEnterpriseInvoice(userId, { amount: rupees, months: count, start_date: start });
      onCreated();
    } catch (err) {
      setError(err.message || 'Could not create the invoice.');
      setConfirming(false);
      setBusy(false);
    }
  };

  return (
    <section data-enterprise-invoice className={`${cardCls} min-w-0 p-5 lg:col-span-2`}>
      <h2 className="card-title">Enterprise invoice</h2>
      <p className="mt-1 text-meta text-slate-500">Use this only after the customer has paid. It adds the invoice to their account and activates the Enterprise plan. It cannot be undone here.</p>
      <form onSubmit={review} noValidate className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-meta font-medium text-slate-600">Amount paid (₹)
          <input name="amount" inputMode="numeric" value={amount} onChange={change(setAmount)} disabled={busy} className={inputCls} />
        </label>
        <label className="text-meta font-medium text-slate-600">Start date
          <input name="start_date" type="date" value={start} onChange={change(setStart)} disabled={busy} className={inputCls} />
        </label>
        <label className="text-meta font-medium text-slate-600">Months (28 days each)
          <input name="months" inputMode="numeric" value={months} onChange={change(setMonths)} disabled={busy} className={inputCls} />
        </label>
        {!confirming && <button type="submit" data-invoice-review className="h-10 rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white hover:bg-indigo-700 sm:justify-self-start">Create invoice</button>}
      </form>
      {confirming && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
          <p className="text-ui text-slate-800">Create a paid invoice of <strong>₹{rupees.toLocaleString('en-IN')}</strong> for <strong>{name}</strong>, {count} {count === 1 ? 'month' : 'months'} from {fmtDate(start)}?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" data-invoice-confirm onClick={create} disabled={busy} className="h-10 rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy ? 'Creating...' : 'Yes, create it'}</button>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-ui font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-ui text-red-600">{error}</p>}
    </section>
  );
}

export default function AdminUserDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    setD(null);
    fetchAdminUser(id).then(setD).catch((e) => setError(e?.status === 404 ? 'This user does not exist.' : (e?.message || 'Could not load this user.')));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const back = <Link to="/admin/users" className="mb-4 inline-flex items-center gap-1.5 text-ui font-medium text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded"><ArrowLeft className="h-4 w-4" aria-hidden="true" />All users</Link>;
  if (error) return <>{back}<ErrorBox message={error} onRetry={error.includes('not exist') ? undefined : load} /></>;
  if (!d) return <>{back}<Spinner label="Loading user" /></>;

  const { profile: p, subscription: s, history, usage: u, login_history: lh } = d;
  const place = [p.city, p.country].filter(Boolean).join(', ');
  return (
    <>
      {back}
      <PageHeader icon={Users} tag="User details" title={p.name} subtitle={p.email}>
        <div className="flex flex-wrap items-center gap-2"><PlanBadge plan={s.plan} planKey={s.plan_key} /><StateBadge state={s.subscription_state} planKey={s.plan_key} /><VerifiedBadge status={p.account_status} /></div>
      </PageHeader>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title="Profile">
          <Rows rows={[
            ['Client ID', p.client_id], ['Company', p.company], ['Location', place || null], ['Phone', p.phone],
            ['Registered', fmtDateTime(p.created_at)], ['Account type', p.account_type === 'Member' ? `Member of ${p.workspace_owner?.name} (${p.workspace_owner?.email})` : 'Owner'],
            ['Team members', p.account_type === 'Owner' ? p.workspace_members : null], ['Email', p.email_verified ? 'Verified' : 'Not verified'],
          ].filter(([, v]) => v !== null)} />
        </Card>
        <Card title="Subscription">
          <Rows rows={[
            ['Plan', s.stored_plan ? `${s.plan} (stored as "${s.stored_plan}")` : s.plan], ['Stored status', s.plan_status],
            ['Start', fmtDate(s.subscription_start)], ['Expiry', fmtDate(s.subscription_end)],
            ['Screenings per month', lim(s.limits.monthly_profiles)], ['Files per upload', lim(s.limits.files_per_upload)], ['Job limit', lim(s.limits.max_jobs)],
            ['Advanced Intelligence', s.advanced_intelligence.active ? `Active until ${fmtDate(s.advanced_intelligence.until)}` : 'Not active'],
          ]} />
        </Card>
        <Card title="Usage">
          <Rows rows={[
            ['Billing cycle', `${fmtDate(u.cycle_start)} to ${fmtDate(u.cycle_end)}`],
            ['Screened this cycle', `${u.screenings_this_cycle}${u.monthly_limit == null ? '' : ` of ${u.monthly_limit}`}`],
            ['Remaining', u.remaining == null ? 'Unlimited' : u.remaining], ['In progress', u.pending],
            ['Jobs', `${u.jobs}${u.max_jobs == null ? '' : ` of ${u.max_jobs}`}`], ['Candidates', u.candidates_total],
            ['Screened in total', u.screenings_completed_total], ['Last screened', fmtDate(u.last_screened_on)],
          ]} />
        </Card>
        <Card title="Subscription history">
          {history.length === 0 ? <p className="mt-3 text-ui text-slate-600">No purchases on record.</p> : (
            <ul className="mt-3 divide-y divide-slate-100">
              {history.map((h) => (
                <li key={h.number} className="py-2.5 text-ui">
                  <p className="font-medium text-slate-900">{h.kind}: {h.plan_name}{h.months ? ` (${h.months} mo)` : ''}{h.advanced ? ' + Advanced Intelligence' : ''}</p>
                  <p className="text-meta text-slate-500">{h.number} · {h.status} · {fmtDate(h.period_start)} to {fmtDate(h.period_end)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {p.account_type === 'Owner' && <EnterpriseInvoiceCard key={p.id} userId={p.id} name={p.name} onCreated={load} />}
        <section className={`${cardCls} min-w-0 p-5 lg:col-span-2`}>
          <h2 className="card-title">User activity</h2>
          <Rows rows={[['Registered', fmtDateTime(p.created_at)], ['Last recorded activity', lh.last_activity_at ? fmtDateTime(lh.last_activity_at) : 'None recorded'], ['Recorded sessions', lh.total], ['Active sessions', lh.active_sessions]]} />
          <h3 className="mt-4 text-ui font-semibold text-slate-900">Login history</h3>
          {lh.tracking_started_at && <p className="mt-1 text-meta text-slate-500">Tracking started on {fmtDate(lh.tracking_started_at)}; earlier sessions were not recorded.</p>}
          {!lh.tracking_started_at && <p className="mt-1 text-meta text-slate-500">Login tracking has not recorded any sign-ins yet; earlier sessions were not recorded.</p>}
          {lh.items.length === 0 ? <p className="mt-3 text-ui text-slate-600">No recorded logins for this account.</p> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-ui">
                <thead><tr className="border-b border-slate-200">{['Login', 'Last activity', 'Logout', 'Duration', 'Browser / OS', 'How it ended', 'Status'].map((h) => <th key={h} scope="col" className="px-3 py-2">{h}</th>)}</tr></thead>
                <tbody>
                  {lh.items.map((x) => (
                    <tr key={x.ref} className="border-b border-slate-100">
                      <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(x.login_at)}, {fmtTime(x.login_at)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(x.last_seen_at)}, {fmtTime(x.last_seen_at)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{x.status === 'active' ? <span className="text-slate-500">Still signed in</span> : logoutText(x)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{sessionDuration(x)}</td>
                      <td className="px-3 py-2.5">{x.browser} / {x.os}</td>
                      <td className="px-3 py-2.5">{HOW_ENDED[x.ended_by] || '-'}</td>
                      <td className="px-3 py-2.5"><SessionBadge status={x.status} presence={x.presence} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-meta text-slate-500">{lh.total > lh.items.length ? `Showing the latest ${lh.items.length} of ${lh.total} logins. ` : ''}Times are shown in your time zone. {SESSION_NOTE}</p>
          <Link to={`/admin/sessions?user_id=${p.id}`} className="mt-2 inline-block text-ui font-medium text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded">Open in Login Activity</Link>
        </section>
      </div>
    </>
  );
}
