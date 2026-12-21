import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Users, UserX, UserMinus, MailWarning, UsersRound, BadgeCheck, UserCheck, Radio, LogIn, Timer } from 'lucide-react';
import { fetchAdminOverview } from '../../api/admin';
import { ErrorBox, PageHeader, SessionBadge, Spinner, cardCls, fmtDateTime, fmtDate, fmtDuration } from '../../components/admin/adminUi';

function Stat({ label, value, icon: Icon, to, hint, tone = 'text-indigo-600 bg-indigo-50' }) {
  const body = (
    <div className={`${cardCls} h-full p-5 transition-shadow ${to ? 'hover:shadow-md' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-ui font-medium text-slate-600">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
      </div>
      <p className="mt-3 text-kpi font-bold tracking-tight text-slate-900">{typeof value === 'number' ? value.toLocaleString('en-GB') : value}</p>
      {hint && <p className="mt-1 text-meta text-slate-500">{hint}</p>}
    </div>
  );
  return to ? <Link to={to} className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">{body}</Link> : body;
}

const DIST = [['free', 'Free', 'bg-slate-400'], ['starter', 'Starter', 'bg-sky-500'], ['growth', 'Growth', 'bg-indigo-500'], ['enterprise', 'Enterprise', 'bg-violet-600']];

function Registrations({ series }) {
  const max = Math.max(1, ...series.map((d) => d.count));
  const total = series.reduce((n, d) => n + d.count, 0);
  const summary = `${total} new ${total === 1 ? 'account' : 'accounts'} in the last 30 days`;
  return (
    <section className={`${cardCls} p-5`} aria-labelledby="reg-title">
      <h2 id="reg-title" className="card-title">New registrations</h2>
      <p className="mt-1 text-ui text-slate-600">{summary}</p>
      <div role="img" aria-label={`${summary}. Daily counts from ${fmtDate(series[0].date)} to ${fmtDate(series[series.length - 1].date)}, highest ${max}.`} className="mt-4 flex h-40 items-end gap-[3px]">
        {series.map((d) => (
          <div key={d.date} title={`${fmtDate(d.date)}: ${d.count}`} className="flex h-full min-w-0 flex-1 items-end">
            <div className={`w-full rounded-t ${d.count ? 'bg-indigo-500' : 'bg-slate-200'}`} style={{ height: d.count ? `${Math.max(6, (d.count / max) * 100)}%` : '2px' }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-meta text-slate-500"><span>{fmtDate(series[0].date)}</span><span>{fmtDate(series[series.length - 1].date)}</span></div>
    </section>
  );
}

function Distribution({ byPlan, total }) {
  return (
    <section className={`${cardCls} p-5`} aria-labelledby="dist-title">
      <h2 id="dist-title" className="card-title">Subscription distribution</h2>
      <p className="mt-1 text-ui text-slate-600">Accounts by plan</p>
      <ul className="mt-4 space-y-3">
        {DIST.map(([key, label, color]) => {
          const n = byPlan[key];
          const pct = total ? Math.round((n / total) * 100) : 0;
          return (
            <li key={key}>
              <div className="flex items-baseline justify-between text-ui"><span className="font-medium text-slate-800">{label}</span><span className="text-slate-600">{n} ({pct}%)</span></div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} /></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    setData(null);
    fetchAdminOverview().then(setData).catch((e) => setError(e?.message || 'Could not load the overview.'));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <PageHeader icon={LayoutDashboard} title="Overview" subtitle="Every registered account and its subscription, from the live database." />
      {error && <ErrorBox message={error} onRetry={load} />}
      {!error && !data && <Spinner label="Loading overview" />}
      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Total users" value={data.total_users} icon={Users} to="/admin/users" />
            <Stat label="Free plan" value={data.by_plan.free} icon={Users} to="/admin/users?plan=free" tone="text-slate-600 bg-slate-100" />
            <Stat label="Starter plan" value={data.by_plan.starter} icon={Users} to="/admin/users?plan=starter" tone="text-sky-600 bg-sky-50" />
            <Stat label="Growth plan" value={data.by_plan.growth} icon={Users} to="/admin/users?plan=growth" />
            <Stat label="Enterprise plan" value={data.by_plan.enterprise} icon={Users} to="/admin/users?plan=enterprise" tone="text-violet-700 bg-violet-100" />
            <Stat label="Active subscriptions" value={data.active_subscriptions} icon={BadgeCheck} to="/admin/subscriptions?status=active" tone="text-emerald-600 bg-emerald-50" />
            <Stat label="Cancelled" value={data.cancelled} icon={UserX} to="/admin/subscriptions?status=cancelled" tone="text-red-600 bg-red-50" />
            <Stat label="Expired" value={data.expired} icon={UserMinus} to="/admin/subscriptions?status=expired" tone="text-slate-600 bg-slate-100" />
            {data.other_inactive > 0 && <Stat label="Other inactive" value={data.other_inactive} icon={UserMinus} to="/admin/users?status=inactive" tone="text-slate-600 bg-slate-100" />}
            <Stat label="Unverified accounts" value={data.unverified_accounts} icon={MailWarning} to="/admin/users?account=unverified" tone="text-slate-600 bg-slate-100" />
            <Stat label="Verified accounts" value={data.total_users - data.unverified_accounts} icon={UserCheck} to="/admin/users?account=verified" tone="text-emerald-600 bg-emerald-50" />
            <Stat label="Workspace members" value={data.workspace_members} icon={UsersRound} to="/admin/users?type=member" tone="text-slate-600 bg-slate-100" />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Registrations series={data.registrations_last_30_days} />
            <Distribution byPlan={data.by_plan} total={data.total_users} />
          </div>
          <h2 className="card-title mt-8">User activity</h2>
          <p className="mt-1 text-meta text-slate-500">
            {data.sessions.tracking_started_at ? `Tracking started on ${fmtDate(data.sessions.tracking_started_at)}; earlier sessions were not recorded.` : 'No sign-ins have been recorded yet; earlier sessions were not recorded.'} "Today" is the UTC calendar day ({data.sessions.today_utc}). "Active now" means heard from in the last {data.sessions.active_now_minutes} minutes.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Registered users" value={data.total_users} icon={Users} to="/admin/users" />
            <Stat label="Active now" value={data.sessions.active_now_users} icon={Radio} to="/admin/sessions?status=active_now" hint={`Users heard from in the last ${data.sessions.active_now_minutes} min`} tone="text-emerald-600 bg-emerald-50" />
            <Stat label="Signed in (valid login)" value={data.sessions.currently_active_users} icon={Radio} to="/admin/sessions?status=active" hint="Not signed out and not expired; may be idle" tone="text-sky-600 bg-sky-50" />
            <Stat label="Logins today" value={data.sessions.logins_today} icon={LogIn} to={`/admin/sessions?date_from=${data.sessions.today_utc}&date_to=${data.sessions.today_utc}`} hint="Each login is one session, so this is also the sessions today" />
            <Stat label="Users active today" value={data.sessions.users_active_today} icon={UserCheck} hint="Logged in or heard from today" tone="text-emerald-600 bg-emerald-50" />
            <Stat label="Not signed in since tracking began" value={data.sessions.never_logged_in} icon={UserMinus} hint="Registered users with no recorded session; includes people who signed in only before tracking started" tone="text-slate-600 bg-slate-100" />
            <Stat label="Average session duration" value={data.sessions.average_completed_duration_seconds == null ? 'No data' : fmtDuration(data.sessions.average_completed_duration_seconds)} icon={Timer} to="/admin/sessions?status=completed" hint={`Logged-out sessions only (${data.sessions.completed_sessions})`} tone="text-slate-600 bg-slate-100" />
          </div>
          <section className={`${cardCls} mt-4 p-5`} aria-labelledby="signedin-title">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="signedin-title" className="card-title">Signed-in users</h2>
              <Link to="/admin/sessions?status=active" className="text-ui font-medium text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded">All signed-in sessions</Link>
            </div>
            <p className="mt-1 text-meta text-slate-500">Sessions that have not been signed out or expired, most recently heard from first. "Active now" = heard from within {data.sessions.active_now_minutes} minutes; "Idle" = signed in but quiet for longer.</p>
            {data.sessions.signed_in_sessions.length === 0 ? <p className="mt-3 text-ui text-slate-600">Nobody has a tracked signed-in session right now.</p> : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-ui">
                  <thead><tr className="border-b border-slate-200">{['User', 'Login', 'Last activity', 'Browser / OS', 'Status'].map((h) => <th key={h} scope="col" className="px-3 py-2">{h}</th>)}</tr></thead>
                  <tbody>
                    {data.sessions.signed_in_sessions.map((x) => (
                      <tr key={x.ref} className="border-b border-slate-100">
                        <td className="px-3 py-2.5"><Link to={`/admin/users/${x.user_id}`} className="font-medium text-slate-900 hover:text-indigo-700 focus:outline-none focus-visible:underline">{x.name}</Link><p className="text-meta text-slate-500">{x.email}</p></td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmtDateTime(x.login_at)}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmtDateTime(x.last_seen_at)}</td>
                        <td className="px-3 py-2.5">{x.browser} / {x.os}</td>
                        <td className="px-3 py-2.5"><SessionBadge status={x.status} presence={x.presence} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className={`${cardCls} mt-4 p-5`} aria-labelledby="recent-title">
            <h2 id="recent-title" className="card-title">Most recently active users</h2>
            {data.sessions.recently_active.length === 0 ? <p className="mt-2 text-ui text-slate-600">No activity recorded yet.</p> : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.sessions.recently_active.map((u) => (
                  <li key={u.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-ui">
                    <Link to={`/admin/users/${u.user_id}`} className="min-w-0 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"><span className="font-medium text-slate-900 hover:text-indigo-700">{u.name}</span> <span className="text-slate-500">{u.email}</span></Link>
                    <span className="text-meta text-slate-500">Last seen {fmtDateTime(u.last_seen_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="mt-6 text-meta text-slate-500">
            Updated {fmtDateTime(data.generated_at)}. Workspace members count under their owner's plan. Revenue is not shown: HireScop does not record real payments yet.
          </p>
        </>
      )}
    </>
  );
}
