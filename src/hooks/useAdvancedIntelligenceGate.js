import { useEffect, useState } from 'react';
import { getStoredUser, setAuthSession } from '../api/config';
import { fetchMe } from '../api/auth';
import { fetchInvoices, BILLING_UPDATED } from '../api/billing';
import { getPlanInfo } from '../utils/planInfo';
import { addonsFromInvoices } from '../utils/advancedIntelligenceAddon.js';

// Plans whose candidate actions (Shortlist, Move to Review, Reject, Edit Note) need the Advanced Intelligence add-on.
const GATED_PLANS = ['free', 'starter', 'growth', 'enterprise'];

/**
 * Whether the Advanced Intelligence prompt belongs on the candidate actions: the account is on the Free, Starter, Growth or Enterprise
 * plan AND has no running Advanced Intelligence add-on. Both facts come from state the app already has: the plan from the account
 * (`user.plan`, refreshed from /api/auth/me) and the add-on from the paid invoices (`advanced`, active for 30 days from
 * purchase: the same rule Settings > Purchased Add-ons uses). Until the invoices have loaded no badge is shown, so an
 * account that already has the add-on never sees one flash up.
 */
export default function useAdvancedIntelligenceGate() {
  const [account, setAccount] = useState(getStoredUser());
  const [invoices, setInvoices] = useState(null);
  const [purchases, setPurchases] = useState(0); // counts purchases made on this page, to read the invoices again

  useEffect(() => {
    const onPurchase = () => setPurchases((n) => n + 1);
    window.addEventListener(BILLING_UPDATED, onPurchase);
    return () => window.removeEventListener(BILLING_UPDATED, onPurchase);
  }, []);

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

  const planId = getPlanInfo(account?.plan).id;
  const isGated = GATED_PLANS.includes(planId);

  useEffect(() => {
    if (!isGated) return undefined; // other plans never need the invoices here
    let alive = true;
    fetchInvoices()
      .then((list) => {
        if (alive) setInvoices((list || []).filter((i) => String(i.status).toLowerCase() === 'paid'));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isGated, purchases]);

  // The Free plan has no Advanced Intelligence add-on at all (the Pricing page lists no add-on price for it and the server refuses
  // the purchase), so a Free account never counts as having it, even if an add-on invoice somehow exists on the account.
  const advancedActive = planId !== 'free' && addonsFromInvoices(invoices || []).some((a) => a.active);
  // Every plan includes the 100-Point Evaluation (the pricing sheet), so it is never locked.
  // Stays locked until the invoices have loaded, so the scores never flash up for an account that has not bought it.
  const evaluationLocked = false;
  // Free also keeps the Missing / Weak Areas findings and the Interview Questions behind the add-on (the Executive Summary
  // stays open: the Pricing page lists it as included in Free). Same wait-for-invoices rule as above.
  const strengthsLocked = ['free', 'starter', 'enterprise'].includes(planId) && !advancedActive; // Candidate Strengths
  const careerLocked = GATED_PLANS.includes(planId) && !advancedActive; // Career Progression
  // Every plan keeps the Missing / Weak Areas findings (Risk / Gap Flags) and the Interview Questions behind the add-on: the
  // Pricing page sells them as part of Advanced Intelligence (Growth and Enterprise already have 100-Point Evaluation).
  const weakAreasLocked = GATED_PLANS.includes(planId) && !advancedActive;
  return { showPremiumBadge: isGated && invoices !== null && !advancedActive, evaluationLocked, strengthsLocked, careerLocked, weakAreasLocked, planId, advancedActive };
}
