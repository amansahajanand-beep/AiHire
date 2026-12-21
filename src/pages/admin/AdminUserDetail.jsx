import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Users } from 'lucide-react';
import { fetchAdminUser } from '../../api/admin';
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
