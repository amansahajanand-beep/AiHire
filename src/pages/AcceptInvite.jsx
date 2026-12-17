import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, XCircle } from 'lucide-react';
import { previewInvite, acceptInvite } from '../api/workspace';
import logo from '../assets/logo.png';
import { ROUTE_TITLES } from '../config/routeTitles';
import useDocumentMeta from '../hooks/useDocumentMeta';
import useWithoutHeadTags from '../hooks/useWithoutHeadTags';
import useNoindex from '../hooks/useNoindex';

const SEO = { title: ROUTE_TITLES['/accept-invite'], description: 'Accept your HireScop workspace invitation.', path: '/accept-invite' };
const input =
  'h-10 w-full rounded-xl border border-slate-200 px-3.5 text-[13px] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200';

export default function AcceptInvite() {
  useDocumentMeta(SEO);
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  useNoindex();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState(token ? '' : 'This invitation link is invalid.');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    previewInvite(token)
      .then((d) => active && setInvite(d))
      .catch((e) => active && setError(e.message || 'This invitation link is invalid.'));
    return () => { active = false; };
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (password.length < 6) { setFormError('Password must be at least 6 characters.'); return; }
    setSaving(true);
    try {
      await acceptInvite({ token, name: name.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setFormError(err.message || 'Could not accept the invitation.');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6" style={{ background: 'linear-gradient(180deg, #F1EEFD 0%, #F8F7FE 100%)' }}>
      <div className="w-full max-w-md rounded-2xl border border-indigo-100/80 bg-white p-6 shadow-[0_24px_60px_-28px_rgba(31,20,80,0.35)] sm:p-10">
        <Link to="/" aria-label="HireScop home" className="mb-7 inline-flex">
          <img src={logo} alt="HireScop" className="h-9 w-auto max-w-[160px] object-contain" />
        </Link>
        {error ? (
          <div className="text-center" data-invite-state="error">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50"><XCircle className="h-7 w-7 text-red-500" aria-hidden /></div>
            <h1 className="text-xl font-bold text-slate-900">Invitation unavailable</h1>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
            <Link to="/login" className="mt-6 inline-flex text-sm font-semibold text-indigo-600 hover:text-indigo-700">Go to Login</Link>
          </div>
        ) : !invite ? (
          <div role="status" className="text-center"><Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-indigo-600" aria-hidden /><h1 className="text-xl font-bold text-slate-900">Checking your invitation…</h1></div>
        ) : (
          <form onSubmit={submit} className="space-y-4" data-invite-state="ready">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Join {invite.workspace}</h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {invite.invited_by} invited you to HireScop as <b>{invite.role}</b>.{' '}
                {invite.existing_account
                  ? 'You already have a HireScop account: enter its password to join. Your own jobs and candidates stay saved in your account and come back if you leave this workspace.'
                  : 'Create your account to get started.'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">Email</label>
              <input value={invite.email} readOnly className={`${input} bg-slate-50 text-slate-500`} />
            </div>
            {!invite.existing_account && (
              <div>
                <label htmlFor="inv-name" className="block text-xs font-semibold text-slate-800 mb-1.5">Full name</label>
                <input id="inv-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={input} />
              </div>
            )}
            <div>
              <label htmlFor="inv-pass" className="block text-xs font-semibold text-slate-800 mb-1.5">{invite.existing_account ? 'Your HireScop password' : 'Password'}</label>
              <input id="inv-pass" type="password" required minLength={6} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={invite.existing_account ? 'current-password' : 'new-password'} className={input} />
            </div>
            {formError && <p role="alert" className="text-xs text-red-600">{formError}</p>}
            <button type="submit" disabled={saving || (!invite.existing_account && !name.trim())} className="btn-3d btn-primary-3d h-11 w-full rounded-xl text-[13px] font-semibold text-white disabled:opacity-60">
              {saving ? (invite.existing_account ? 'Joining...' : 'Creating account...') : (invite.existing_account ? 'Join workspace' : 'Accept invitation')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
