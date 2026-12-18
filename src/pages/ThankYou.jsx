import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { resendVerification } from '../api/auth';
import { CheckCircle2, MailCheck, ArrowLeft } from 'lucide-react';
import logo from '../assets/logo.png';
import { ROUTE_TITLES } from '../config/routeTitles';
import useDocumentMeta from '../hooks/useDocumentMeta';
import useWithoutHeadTags from '../hooks/useWithoutHeadTags';
import useNoindex from '../hooks/useNoindex';

const THANK_YOU_SEO = {
  title: ROUTE_TITLES['/thank-you'],
  description: 'Your HireScop account has been created.',
  path: '/thank-you',
};

/*
 * Shown after sign-up. The email comes from the navigation state set by the Sign-up page (there is nothing to show without it).
 * "We've sent a verification link" is claimed only when the sign-up response itself confirmed it (`emailSent`); otherwise the page
 * says it could not confirm that, instead of pretending. "Resend" calls the backend and shows the server's real answer.
 */
const COOLDOWN = 60;

export default function ThankYou() {
  useDocumentMeta(THANK_YOU_SEO);
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  useNoindex();
  const { state } = useLocation();
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  if (!state?.email) return <Navigate to="/register" replace />;
  const { email, emailSent } = state;

  const handleResend = async () => {
    setMsg(''); setErr(''); setSending(true);
    try {
      const data = await resendVerification(email);
      setMsg(data?.message || 'A new verification link has been sent.');
      setWait(COOLDOWN);
    } catch (e) {
      setErr(e.message || 'Could not resend the email. Please try again.');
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

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" strokeWidth={1.8} aria-hidden />
        </div>
        <h1 className="text-[22px] font-bold leading-tight tracking-tight text-slate-900 sm:text-2xl">Thank You for Creating Your Account!</h1>
        <p className="mt-2 text-sm text-slate-500">Your account has been created successfully.</p>

        <div className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-left">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MailCheck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden /> Verify your email address
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
            {emailSent
              ? "We've sent a verification link to your registered email address."
              : "We couldn't confirm that a verification email was sent to your registered email address."}
          </p>
          <p data-thank-you-email className="mt-2 break-all rounded-lg border border-indigo-100 bg-white px-3 py-2 text-sm font-semibold text-indigo-700">{email}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
            {emailSent
              ? 'Please check your inbox and click the verification link to activate your account.'
              : 'If a verification link reaches your inbox, please click it to continue.'}
          </p>
        </div>

        <button
          type="button" data-resend onClick={handleResend} disabled={sending || wait > 0}
          className="mt-5 h-11 w-full rounded-xl border border-indigo-200 bg-white text-[13px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? 'Sending...' : wait > 0 ? `Resend available in ${wait}s` : 'Resend Verification Email'}
        </button>
        {msg && <p role="status" data-resend-msg className="mt-2 text-xs font-medium text-emerald-700">{msg}</p>}
        {err && <p role="alert" data-resend-err className="mt-2 text-xs text-red-600">{err}</p>}

        <Link
          to="/login"
          className="btn-3d btn-primary-3d mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[13px] font-semibold text-white"
          style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Login
        </Link>
      </div>
    </div>
  );
}
