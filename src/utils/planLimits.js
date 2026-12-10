/*
 * Resume-upload limits per plan, from the pricing page ("CVs analyzed in single scanning" and "Resume format").
 * Keep in step with backend/app/plan_limits.py. An unknown or legacy plan name gets the Free limits.
 */
const PER_FILE_MB = 2;

const LIMITS = {
  free: { maxFiles: 10, docs: false },
  starter: { maxFiles: 10, docs: false },
  growth: { maxFiles: 50, docs: true },
  enterprise: { maxFiles: 100, docs: true },
};

export function uploadLimits(planName) {
  const l = LIMITS[String(planName || '').trim().toLowerCase()] || LIMITS.free;
  return { ...l, perFileMb: PER_FILE_MB, totalMb: l.maxFiles * PER_FILE_MB };
}

const PAID = ['starter', 'growth', 'enterprise'];

/** True for a purchased plan (Starter, Growth or Enterprise). Free, the legacy "Pro" default and blanks are not. */
export const isPaidPlan = (planName) => PAID.includes(String(planName || '').trim().toLowerCase());

/** The name to show for an account's plan: a purchased plan keeps its name, everything else is "Free". */
export function planLabel(planName) {
  const key = String(planName || '').trim().toLowerCase();
  return PAID.includes(key) ? key.charAt(0).toUpperCase() + key.slice(1) : 'Free';
}
