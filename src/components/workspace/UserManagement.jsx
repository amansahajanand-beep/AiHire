import { useCallback, useEffect, useState } from 'react';
import { UserPlus, X, Copy, Check } from 'lucide-react';
import { fetchWorkspaceMembers, inviteUser, cancelInvite, removeMember } from '../../api/workspace';
import { getInitials } from '../../utils/helpers';
import { getStoredUser } from '../../api/config';
import { planLabel } from '../../utils/planLimits';
import UploadLimitModal from '../ui/UploadLimitModal';

const field =
  'w-full h-10 px-3 text-ui text-slate-900 placeholder:text-slate-500 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';
const ghostBtn =
  'inline-flex items-center justify-center h-8 px-3 rounded-lg border border-slate-200 bg-white text-meta font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60';

const daysLeft = (iso) => Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));

/** Settings > User Management: the people in this workspace, pending invitations, and the Invite user dialog. */
export default function UserManagement() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Member');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [confirmId, setConfirmId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [limitOpen, setLimitOpen] = useState(false); // the "User Limit Reached" popup with Upgrade Plan

  const load = useCallback(async () => {
    try {
      setData(await fetchWorkspaceMembers());
      setError('');
    } catch (e) {
      setError(e.message || 'Could not load users.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const full = data ? data.seats_used >= data.seats_max : false;
  const plan = planLabel(getStoredUser()?.plan);

  const closeDialog = () => {
    if (sending) return;
    setOpen(false); setEmail(''); setRole('Member'); setFormError(''); setResult(null); setCopied(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError(''); setSending(true);
    try {
      const res = await inviteUser({ email: email.trim(), role });
      setResult(res);
      setEmail('');
      await load();
    } catch (err) {
      setFormError(err.message || 'Could not send the invitation.');
    } finally {
      setSending(false);
    }
  };

  const act = async (id, fn) => {
    setBusyId(id); setError('');
    try { await fn(id); setConfirmId(''); await load(); } catch (e) { setError(e.message || 'Something went wrong.'); } finally { setBusyId(''); }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(result.accept_url); setCopied(true); } catch { /* the link stays visible to copy by hand */ }
  };

  return (
    <>
      <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <p className="text-meta text-slate-500" data-testid="seat-count">
          {data ? `${data.seats_used} of ${data.seats_max} user${data.seats_max === 1 ? '' : 's'} used on your plan` : 'Loading users...'}
        </p>
        {data?.can_manage && (
          <button
            type="button"
            onClick={() => (full ? setLimitOpen(true) : setOpen(true))}
            className="btn-3d btn-primary-3d inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-ui font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
          >
            <UserPlus className="w-4 h-4" strokeWidth={2.2} /> Invite user
          </button>
        )}
      </div>

      <div className="p-6 space-y-3">
        {error && <p role="alert" className="text-meta text-red-600">{error}</p>}

        {data?.members.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50/70 border border-slate-100 rounded-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
                <span className="text-meta font-semibold text-indigo-700">{getInitials(m.name)}</span>
              </div>
              <div className="min-w-0">
                <p className="text-ui font-semibold text-slate-900 truncate">{m.name}{m.is_owner && <span className="ml-1.5 text-meta font-medium text-slate-500">Owner</span>}</p>
                <p className="text-meta text-slate-500 truncate">{m.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-meta font-medium text-slate-600 bg-white px-2 py-1 rounded-md border border-slate-200">{m.role}</span>
              {data.can_manage && !m.is_owner && (
                confirmId === m.id ? (
                  <>
                    <button type="button" disabled={busyId === m.id} onClick={() => act(m.id, removeMember)} className="inline-flex items-center justify-center h-8 px-3 rounded-lg bg-red-600 text-meta font-medium text-white hover:bg-red-700 disabled:opacity-60">Confirm remove</button>
                    <button type="button" onClick={() => setConfirmId('')} className={ghostBtn}>Cancel</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmId(m.id)} className={ghostBtn}>Remove</button>
                )
              )}
            </div>
          </div>
        ))}

        {data?.invites.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-3 border border-dashed border-slate-200 rounded-xl">
            <div className="min-w-0">
              <p className="text-ui font-semibold text-slate-900 truncate">{i.email}</p>
              <p className="text-meta text-slate-500">Invitation pending, expires in {daysLeft(i.expires_at)} day{daysLeft(i.expires_at) === 1 ? '' : 's'}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-meta font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200">Pending · {i.role}</span>
              {data.can_manage && (
                <button type="button" disabled={busyId === i.id} onClick={() => act(i.id, cancelInvite)} className={ghostBtn}>Cancel invite</button>
              )}
            </div>
          </div>
        ))}

        {data && !data.can_manage && <p className="text-meta text-slate-500">Only workspace admins can invite or remove users.</p>}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="invite-title" onClick={(e) => e.target === e.currentTarget && closeDialog()}>
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="invite-title" className="dialog-title">Invite a user</h3>
                <p className="text-meta text-slate-500 mt-1">They get an email link to join your workspace. If they already have a HireScop account, they just sign in with it.</p>
              </div>
              <button type="button" aria-label="Close" onClick={closeDialog} className="tap-target p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"><X className="w-4 h-4" /></button>
            </div>

            {result ? (
              <div className="mt-5 space-y-3">
                <p role="status" className={`text-ui ${result.email_sent ? 'text-emerald-700' : 'text-amber-700'}`}>{result.message}</p>
                {result.accept_url && (
                  <div className="space-y-2">
                    <p className="text-meta text-slate-500">
                      {result.email_sent ? "Didn't get the email? Check Spam, or copy this link and send it to them yourself:" : 'Invitation link:'}
                    </p>
                    <input readOnly value={result.accept_url} onFocus={(e) => e.target.select()} className={`${field} text-meta`} aria-label="Invitation link" />
                    <button type="button" onClick={copyLink} className={ghostBtn}>{copied ? <><Check className="w-3.5 h-3.5 mr-1" />Copied</> : <><Copy className="w-3.5 h-3.5 mr-1" />Copy link</>}</button>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => { setResult(null); setCopied(false); }} className={ghostBtn} disabled={full}>Invite another</button>
                  <button type="button" onClick={closeDialog} className="inline-flex items-center justify-center h-8 px-3 rounded-lg bg-slate-900 text-meta font-medium text-white hover:bg-slate-800">Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="invite-email" className="field-label block mb-1.5">Email address</label>
                  <input id="invite-email" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className={field} />
                </div>
                <div>
                  <label htmlFor="invite-role" className="field-label block mb-1.5">Role</label>
                  <select id="invite-role" value={role} onChange={(e) => setRole(e.target.value)} className={field}>
                    <option value="Member">Member: works on jobs and candidates</option>
                    <option value="Admin">Admin: can also invite and remove users</option>
                  </select>
                </div>
                {formError && <p role="alert" className="text-meta text-red-600">{formError}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={closeDialog} className={ghostBtn} disabled={sending}>Cancel</button>
                  <button type="submit" disabled={sending || !email.trim()} className="inline-flex items-center justify-center h-8 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-meta font-semibold text-white disabled:opacity-60">{sending ? 'Sending...' : 'Send invitation'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      <UploadLimitModal
        open={limitOpen}
        count={data?.seats_used}
        limit={data?.seats_max}
        planName={plan}
        title="User Limit Reached"
        message={`You've reached your ${plan} Plan limit of ${data?.seats_max} ${data?.seats_max === 1 ? 'user' : 'users'}.`}
        detail={plan === 'Enterprise' ? 'Contact Us to invite more people.' : 'Upgrade your plan to invite more people.'}
        contact={plan === 'Enterprise'}
        upgrade={plan !== 'Enterprise'}
        onClose={() => setLimitOpen(false)}
      />
    </>
  );
}
