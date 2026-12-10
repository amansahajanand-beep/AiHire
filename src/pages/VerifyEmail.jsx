import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, XCircle, ArrowLeft } from 'lucide-react';
import { verifyEmail, resendVerification } from '../api/auth';
import logo from '../assets/logo.png';
import { ROUTE_TITLES } from '../config/routeTitles';
import useDocumentMeta from '../hooks/useDocumentMeta';
import useWithoutHeadTags from '../hooks/useWithoutHeadTags';
import useNoindex from '../hooks/useNoindex';

const VERIFY_SEO = { title: ROUTE_TITLES['/verify-email'], description: 'Verify your HireScop email address.', path: '/verify-email' };
const NOTICE = 'Email verified successfully. You can now log in.';

// One request per token, even when React runs the effect twice (dev StrictMode): the token is single use.
const inflight = new Map();
function verifyOnce(token) {
  if (!inflight.has(token)) inflight.set(token, verifyEmail(token));
  return inflight.get(token);
}

export default function VerifyEmail() {
  useDocumentMeta(VERIFY_SEO);
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  useNoindex();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [error, setError] = useState(token ? '' : 'This verification link is invalid.');
  const [email, setEmail] = useState('');
  const [resendMsg, setResendMsg] = useState('');
  const [resendErr, setResendErr] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyOnce(token)
      .then(() => active && navigate('/login', { replace: true, state: { notice: NOTICE } }))
      .catch((err) => active && setError(err.message || 'This verification link is invalid.'));
    return () => { active = false; };
  }, [token, navigate]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendMsg(''); setResendErr(''); setSending(true);
    try {
      const data = await resendVerification(email.trim());
      setResendMsg(data?.message || 'A new verification link has been sent.');
    } catch (err) {
      setResendErr(err.message || 'Could not resend the email. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6" style={{ background: 'linear-gradient(180deg, #F1EEFD 0%, #F8F7FE 100%)' }}>
      <div className="w-full max-w-md rounded-2xl border border-indigo-100/80 bg-white p-6 text-center shadow-[0_24px_60px_-28px_rgba(31,20,80,0.35)] sm:p-10">
        <Link to="/" aria-label="HireScop home" className="mb-7 inline-flex">
          <img src={logo} alt="HireScop" className="h-9 w-auto max-w-[160px] object-contain" />
        </Link>
        {!error ? (
          <div role="status" data-verify-state="loading">
            <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-indigo-600" aria-hidden />
            <h1 className="text-xl font-bold text-slate-900">Verifying your email…</h1>
          </div>
        ) : (
          <div data-verify-state="error">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
              <XCircle className="h-7 w-7 text-red-500" aria-hidden />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Verification failed</h1>
            <p data-verify-error className="mt-2 text-sm text-slate-500">{error}</p>
            <form onSubmit={handleResend} className="mt-6 space-y-3 text-left">
              <label className="block text-xs font-semibold text-slate-800">Send me a new verification link</label>
              <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com"
                className="h-10 w-full rounded-xl border border-slate-200 px-3.5 text-[13px] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <button type="submit" disabled={sending} className="btn-3d btn-primary-3d h-11 w-full rounded-xl text-[13px] font-semibold text-white disabled:opacity-60" style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}>
                {sending ? 'Sending...' : 'Resend Verification Email'}
              </button>
              {resendMsg && <p role="status" className="text-center text-xs font-medium text-emerald-700">{resendMsg}</p>}
              {resendErr && <p role="alert" className="text-center text-xs text-red-600">{resendErr}</p>}
            </form>
            <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
              <ArrowLeft className="h-4 w-4" /> Back to Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
