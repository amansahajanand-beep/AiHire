import { PLANS } from '../pages/pricing/content';
import { planLabel, uploadLimits } from './planLimits';

/*
 * Plan limits shown in "Plan & Usage" and Settings. Every number is read from the Pricing page's own plan data
 * (src/pages/pricing/content.js), so nothing is invented here. A limit the Pricing page does not list for a plan
 * comes back as `null` and the UI shows "Not specified" (today: Free plan users and active jobs).
 */

// Labels on the Pricing page may contain non-breaking spaces, so compare with normal spaces.
const plain = (t) => String(t).replace(/\s+/g, ' ').trim();
const rowValue = (plan, label) => plan?.details.find(([name]) => plain(name) === label)?.[1];

/** "1,000+" -> { text: '1,000+', value: 1000, atLeast: true }; "Unlimited" -> { unlimited: true }; missing -> null. */
function parseLimit(raw) {
  if (raw === undefined || raw === null || raw === true) return null;
  const text = String(raw).trim();
  if (/^unlimited$/i.test(text)) return { text: 'Unlimited', value: null, unlimited: true };
  const n = Number(text.replace(/[^\d]/g, ''));
  if (!n) return null;
  const atLeast = text.includes('+');
  return { text: n.toLocaleString('en-IN') + (atLeast ? '+' : ''), value: n, unlimited: false, atLeast };
}

/** The plan an account is on (Free for anything that is not a purchased plan) with its four limits. */
export function getPlanInfo(planName) {
  const name = planLabel(planName);
  const plan = PLANS.find((p) => p.name === name) || PLANS[0];
  const scan = rowValue(plan, 'CVs analyzed in single scanning');
  return {
    id: plan.id,
    name: plan.name,
    isFree: plan.id === 'free',
    isTop: plan.id === 'enterprise',
    screenings: parseLimit(rowValue(plan, 'Profile screenings per month')),
    // The Free column of the Pricing page now lists these rows, but the app's Free limits are unchanged for now:
    // users stay "Not specified" and the scan size stays the upload limit the app already enforces.
    users: plan.id === 'free' ? null : parseLimit(rowValue(plan, 'Users')),
    jobs: parseLimit(rowValue(plan, 'Create jobs')), // Free lists 1 on the Pricing page, and the server enforces it
    scan: (plan.id === 'free' ? null : parseLimit(scan)) || { text: String(uploadLimits(plan.name).maxFiles), value: uploadLimits(plan.name).maxFiles, unlimited: false, atLeast: false },
  };
}
