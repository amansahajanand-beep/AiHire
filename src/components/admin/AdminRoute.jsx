import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getToken, setAuthSession } from '../../api/config';
import { fetchMe } from '../../api/auth';
import useNoindex from '../../hooks/useNoindex';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import { PRIVATE_DESCRIPTION, titleForPath } from '../../config/routeTitles';

/**
 * Requires a signed-in Super Admin. Guests go to /login; signed-in accounts that are not admins go to /dashboard.
 * The decision comes from the server (GET /api/auth/me), never from what is stored in the browser, so editing local storage
 * opens nothing. This only decides what the UI shows: every /api/admin call is checked again on the server.
 */
export default function AdminRoute() {
  const location = useLocation();
  useDocumentMeta({ title: titleForPath(location.pathname), description: PRIVATE_DESCRIPTION });
  useNoindex('noindex, nofollow');
  useWithoutHeadTags('link[rel="canonical"]');
  useWithoutHeadTags('meta[name="keywords"]');
  const hasToken = Boolean(getToken());
  const [state, setState] = useState(hasToken ? 'checking' : 'guest'); // checking | ok | denied | error | guest
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hasToken) return undefined;
    let alive = true;
    fetchMe()
      .then((user) => {
        if (!alive) return;
        if (user) setAuthSession({ user });
        setState(user?.is_super_admin ? 'ok' : 'denied');
      })
      .catch((err) => {
        // A 401 has already cleared the session and moved to /login (api/client.js). Anything else is a network or server problem.
        if (alive && err?.status !== 401) setState('error');
      });
    return () => { alive = false; };
  }, [hasToken, attempt]);

  if (state === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (state === 'denied') return <Navigate to="/dashboard" replace />;
  if (state === 'error') {
    return (
      <div className="min-h-screen grid place-items-center bg-[#F2F2F5] px-4">
        <div role="alert" className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="card-title">Could not check your access</p>
          <p className="mt-1.5 text-ui text-slate-600">The server could not be reached. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => { setState('checking'); setAttempt((n) => n + 1); }}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-indigo-600 px-4 text-ui font-semibold text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (state !== 'ok') {
    return (
      <div role="status" className="min-h-screen grid place-items-center bg-[#F2F2F5]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" aria-hidden="true" />
        <span className="sr-only">Checking your access</span>
      </div>
    );
  }
  return <Outlet />;
}
