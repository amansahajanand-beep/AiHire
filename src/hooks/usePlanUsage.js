import { useCallback, useEffect, useState } from 'react';
import { getStoredUser, setAuthSession } from '../api/config';
import { fetchMe } from '../api/auth';
import { fetchInvoices } from '../api/billing';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchJobs } from '../store/slices/jobsSlice';

/**
 * The signed-in account's plan and what it has used so far. The plan name and status come from the account
 * (`user.plan`, `user.plan_status`, refreshed from /api/auth/me); usage comes from data the app already loads.
 * `latestInvoice` (the newest paid invoice, if any) supplies the billing cycle and renewal date.
 */
export default function usePlanUsage({ withInvoices = false } = {}) {
  const dispatch = useAppDispatch();
  const totals = useAppSelector((s) => s.dashboard.totals);
  const jobs = useAppSelector((s) => s.jobs.items);
  const [account, setAccount] = useState(getStoredUser());
  const [latestInvoice, setLatestInvoice] = useState(null);
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);
  const [paidInvoices, setPaidInvoices] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    dispatch(fetchJobs()); // the page itself loads the dashboard totals
  }, [dispatch]);

  useEffect(() => {
    let alive = true;
    fetchMe()
      .then((u) => {
        if (!alive) return;
        setAccount(u);
        setAuthSession({ user: u });
      })
      .catch(() => {});
    const onUser = () => setAccount(getStoredUser());
    window.addEventListener('hireai:user-updated', onUser);
    return () => {
      alive = false;
      window.removeEventListener('hireai:user-updated', onUser);
    };
  }, []);

  useEffect(() => {
    if (!withInvoices) return undefined;
    let alive = true;
    fetchInvoices()
      // The current subscription is the paid invoice whose period ends last.
      .then((list) => {
        if (!alive) return;
        const paid = (list || []).filter((i) => String(i.status).toLowerCase() === 'paid');
        paid.sort((a, b) => String(b.period_end).localeCompare(String(a.period_end)));
        // An add-on-only invoice has no plan period (months 0), so it never sets the billing cycle or renewal date.
        setLatestInvoice(paid.find((i) => Number(i.months) > 0) || null);
        setPaidInvoices(paid);
        setInvoicesLoaded(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [withInvoices, reloadKey]);

  return {
    plan: account?.plan,
    status: account?.plan_status,
    usage: {
      screenings: totals ? Number(totals.candidatesScreened ?? 0) : undefined,
      jobs: Array.isArray(jobs) ? jobs.filter((j) => j.status === 'Published').length : undefined,
      users: account ? 1 : undefined,
    },
    latestInvoice,
    invoicesLoaded,
    paidInvoices,
    reloadKey,
    reload,
  };
}
