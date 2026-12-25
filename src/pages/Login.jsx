import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Upload, FileSearch, Zap, UserCheck, Mail, Lock, Sparkles,
} from 'lucide-react';
import { login, resendVerification } from '../api/auth';
import { resolvePostAuthPath } from '../api/postAuthTarget';
import { getStoredUser } from '../api/config';
import { ROUTE_TITLES } from '../config/routeTitles';
import useDocumentMeta from '../hooks/useDocumentMeta';
import useWithoutHeadTags from '../hooks/useWithoutHeadTags';
import useNoindex from '../hooks/useNoindex';
import PasswordEyeButton from '../components/auth/PasswordEyeButton';
import { PASSWORD_INPUT_PROPS } from '../components/auth/passwordInputProps';

const LOGIN_SEO = {
  title: ROUTE_TITLES['/login'],
  description: 'Log in to your HireScop account to screen resumes, review candidate reports and manage your recruitment activities with ease.',
  path: '/login',
  // Share image for this page: the HireScop header logo (380 x 132 WebP in /public).
  image: { url: 'https://hirescop.com/assets/logo.webp', type: 'image/webp', width: '400', height: '122', alt: 'HireScop logo' },
};

export default function Login() {
  useDocumentMeta(LOGIN_SEO);
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  useNoindex();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // The server answers 403 when the password is right but the email address is not verified yet: offer a new link right here.
  const [unverified, setUnverified] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [resendErr, setResendErr] = useState('');
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setUnverified(false); setResendMsg(''); setResendErr('');
    setLoading(true);
    try {
      await login({ email, password });
      // an admin lands on the Admin Panel (also when sign-in was asked for by the user dashboard)
      const isAdmin = Boolean(getStoredUser()?.is_super_admin);
      const from = location.state?.from;
      navigate(resolvePostAuthPath(isAdmin && from === '/dashboard' ? undefined : from, isAdmin ? '/admin' : '/dashboard'), { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
      setUnverified(err.status === 403);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendMsg(''); setResendErr(''); setResending(true);
    try {
      const data = await resendVerification(email.trim());
      setResendMsg(data?.message || 'A new verification link has been sent.');
    } catch (err) {
      setResendErr(err.message || 'Could not resend the email. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-white grid lg:grid-cols-2">
      {/* Left: logo, centred form, footer */}
      <div className="relative flex flex-col min-h-[640px] lg:min-h-screen">
        <div className="px-6 sm:px-8 pt-6">
          <Link to="/" aria-label="HireScop home" className="tap-target inline-flex">
            <img src="/assets/logo.webp" width="400" height="122" alt="HireScop" className="h-10 w-auto max-w-[190px] object-contain object-left" />
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 py-10">
          <div className="w-full max-w-[300px]">
            <h1 className="text-[28px] font-bold tracking-tight text-slate-900 leading-tight">Welcome back</h1>
            <p className="text-[13px] text-slate-500 mt-1.5 mb-7">Sign in to your account</p>

            {/* Shown only when another screen navigates here with `state.notice` (e.g. after a completed email verification). */}
            {location.state?.notice && (
              <p role="status" data-login-notice className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                {location.state.notice}
              </p>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Email address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" strokeWidth={1.8} />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full h-11 pl-9 pr-3.5 text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" strokeWidth={1.8} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...PASSWORD_INPUT_PROPS}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-9 pr-10 text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400"
                  />
                  <PasswordEyeButton shown={showPassword} onToggle={() => setShowPassword(!showPassword)} />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 accent-indigo-600 focus:ring-indigo-500" />
                  <span className="text-xs text-slate-600">Remember me</span>
                </label>
                <Link to="/forgot-password" className="inline-block py-3.5 -my-3.5 text-xs font-medium text-indigo-600 hover:text-indigo-700">Forgot password?</Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-3d btn-primary-3d w-full h-11 rounded-xl text-white text-[13px] font-semibold disabled:opacity-60"
                style={{ background: 'linear-gradient(180deg, #7B5CF0 0%, #6B47E6 100%)' }}
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
              {error && <p className="text-xs text-red-600 text-center">{error}</p>}
              {unverified && (
                <div className="text-center">
                  <button
                    type="button" data-resend onClick={handleResend} disabled={resending}
                    className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-xs font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-700 disabled:opacity-60"
                  >
                    {resending ? 'Sending...' : 'Resend verification email'}
                  </button>
                  {resendMsg && <p role="status" data-resend-msg className="text-xs font-medium text-emerald-700">{resendMsg}</p>}
                  {resendErr && <p role="alert" data-resend-err className="text-xs text-red-600">{resendErr}</p>}
                </div>
              )}
            </form>

            <p className="text-center text-xs text-slate-500 mt-6">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">Sign up</Link>
            </p>
          </div>
        </div>

        <div className="px-6 sm:px-8 pb-6 flex items-center justify-between text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} HireScop</span>
          <span className="flex items-center gap-4">
            <Link to="/privacy-policy" className="tap-target hover:text-indigo-700 hover:underline underline-offset-2">Privacy</Link>
            <Link to="/terms-and-conditions" className="tap-target hover:text-indigo-700 hover:underline underline-offset-2">Terms</Link>
          </span>
        </div>
      </div>

      {/* Right: lavender gradient with a faint grid, headline, badges, match card and ranking */}
      <div className="p-3 lg:min-h-screen">
        <div
          className="relative h-full lg:min-h-[460px] rounded-[26px] overflow-hidden border border-indigo-100/80 px-6 sm:px-10 pt-10 pb-8 flex flex-col"
          style={{
            background:
              'linear-gradient(rgba(107,71,230,0.07) 1px, transparent 1px) 0 0 / 40px 40px, linear-gradient(90deg, rgba(107,71,230,0.07) 1px, transparent 1px) 0 0 / 40px 40px, linear-gradient(180deg, #F1EEFD 0%, #F6F4FE 100%)',
          }}
        >
          <div className="pointer-events-none absolute -top-16 -right-16 w-80 h-80 rounded-full" style={{ background: 'radial-gradient(circle, rgba(129,104,238,0.35) 0%, rgba(129,104,238,0) 70%)' }} />

          <div className="relative mx-auto w-full max-w-[620px] flex-1 flex flex-col">
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 px-3 h-7 rounded-full bg-white border border-indigo-100 text-[11px] font-medium text-indigo-700 shadow-sm">
              <Sparkles className="w-3 h-3" /> AI Resume Screening
            </span>
            <h2 className="mt-5 text-[30px] font-bold tracking-tight text-slate-900 leading-tight">Smart hiring with HireScop</h2>
            <p className="mt-3 text-[13px] text-slate-600 leading-relaxed max-w-[360px]">
              Our AI analyzes resumes, matches candidates with jobs, and helps you build the best team.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {[
                { icon: Upload, label: 'Upload Resumes' },
                { icon: FileSearch, label: 'AI Analysis' },
                { icon: Zap, label: 'Match Score' },
                { icon: UserCheck, label: 'Shortlist & Hire' },
              ].map(({ icon: Icon, label }) => (
                <span key={label} className="inline-flex items-center gap-2 pl-1.5 pr-3 h-8 rounded-xl bg-white border border-slate-200/80 text-[11px] font-medium text-slate-800 shadow-[0_1px_2px_rgba(18,18,28,0.05)]">
                  <span className="w-5 h-5 rounded-md bg-indigo-600 flex items-center justify-center">
                    <Icon className="w-3 h-3 text-white" strokeWidth={2} />
                  </span>
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* floating match-score card (desktop) */}
          <div className="hidden lg:flex relative self-end mt-10 mb-6 items-center gap-3 rounded-2xl px-3.5 py-3 text-white shadow-[0_18px_40px_-14px_rgba(31,20,80,0.7)]" style={{ background: '#1B1442' }}>
            <svg width="40" height="40" viewBox="0 0 40 40" className="-rotate-90 shrink-0" aria-hidden>
              <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="4" />
              <circle cx="20" cy="20" r="16" fill="none" stroke="#A58BFF" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 16 * 0.78} ${2 * Math.PI * 16}`} />
            </svg>
            <span className="absolute left-3.5 top-3 w-10 h-10 flex items-center justify-center text-[10px] font-bold">78%</span>
            <div className="leading-tight">
              <p className="text-[11px] font-semibold">Top match</p>
              <p className="text-[10px] text-indigo-300">Recommended</p>
            </div>
          </div>

          {/* candidate ranking panel (desktop) */}
          <div className="hidden lg:block relative mt-auto rounded-2xl bg-white border border-slate-200/80 shadow-[0_18px_40px_-20px_rgba(31,20,80,0.3)] p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[12px] font-semibold text-slate-900">Full Stack Developer</p>
                <p className="font-mono text-[9.5px] text-slate-500 mt-0.5">JOB-A104B6 · ranked by match</p>
              </div>
              <span className="font-mono text-[9px] tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-1.5 py-0.5">LIVE</span>
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {[
                ['AM', 'Aarav Mehta', 78],
                ['DS', 'Diya Shah', 76],
                ['KN', 'Kabir Nair', 75],
                ['AR', 'Anaya Rao', 70],
                ['VI', 'Vihaan Iyer', 67],
              ].map(([initials, name, pct]) => (
                <div key={name} className="flex items-center gap-3 py-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-semibold flex items-center justify-center">{initials}</span>
                  <span className="flex-1 text-[11px] font-medium text-slate-800">{name}</span>
                  <span className="w-20 h-1 rounded-full bg-slate-100 overflow-hidden">
                    <span className="block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: pct >= 70 ? '#1FA971' : '#C98A00' }} />
                  </span>
                  <span className={`w-7 text-right text-[11px] font-semibold tabular-nums ${pct >= 70 ? 'text-emerald-600' : 'text-amber-600'}`}>{pct}%</span>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
