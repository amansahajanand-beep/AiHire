import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck, ArrowLeft } from 'lucide-react';
import { forgotPassword } from '../api/auth';
import { ROUTE_TITLES } from '../config/routeTitles';
import useDocumentMeta from '../hooks/useDocumentMeta';
import useWithoutHeadTags from '../hooks/useWithoutHeadTags';
import useNoindex from '../hooks/useNoindex';

const FORGOT_PASSWORD_SEO = {
  title: ROUTE_TITLES['/forgot-password'],
  description: 'Forgot your HireScop password? Reset it securely to regain access to your account and continue your recruitment activities.',
  path: '/forgot-password',
  // Share image for this page: the HireScop header logo (380 x 132 WebP in /public).
  image: { url: 'https://hirescop.com/assets/logo.webp', type: 'image/webp', width: '400', height: '122', alt: 'HireScop logo' },
};

export default function ForgotPassword() {
  useDocumentMeta(FORGOT_PASSWORD_SEO);
  useWithoutHeadTags('script[type="application/ld+json"]');
  useWithoutHeadTags('meta[name="keywords"]');
  useNoindex();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 sm:p-10">
        <Link to="/" aria-label="HireScop home" className="tap-target mb-8 inline-flex">
          <img src="/assets/logo.webp" width="400" height="122" alt="HireScop" className="h-9 w-auto max-w-[160px] object-contain" />
        </Link>

        {sent ? (
          <div className="text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
              <MailCheck className="w-7 h-7 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Check your email</h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              If an account exists for <span className="font-semibold text-slate-700">{email}</span>, we&apos;ve sent a
              link to reset your password. It expires in 30 minutes.
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-slate-900 mb-1">Forgot your password?</h1>
            <p className="text-sm text-slate-500 mb-6">Enter your email and we&apos;ll send you a reset link.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full min-h-11 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-3d btn-primary-3d w-full min-h-11 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {loading ? 'Sending...' : 'Send reset link'}
              </button>
              {error && <p className="text-sm text-red-600 text-center">{error}</p>}
            </form>
          </>
        )}

        <Link to="/login" className="tap-target mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
          <ArrowLeft className="w-4 h-4" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}
