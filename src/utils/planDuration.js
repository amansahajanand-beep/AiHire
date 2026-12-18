/*
 * Plan end-date maths for the Starter / Growth duration picker. Pure functions, no hardcoded dates: the start date is
 * always passed in (the subscription's start / activation date; the pricing UI uses "today").
 *
 * In HireScop's subscription system one month is exactly 28 days (not 30, not a calendar month), so
 * 3 / 6 / 12 months = 84 / 168 / 336 days. Calendar-month arithmetic (setMonth) is deliberately not used.
 */

export const DAYS_PER_MONTH = 28;

/** Advanced Intelligence add-on: access lasts exactly 30 days from the purchase date (not 28, not a calendar month). */
export const ADDON_DAYS = 30;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function addDays(start, days) {
  const s = startOfDay(start);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + days);
}

/** Number of days a plan of `months` subscription months runs. */
export const planDays = (months) => months * DAYS_PER_MONTH;

/** End date for a duration option (`{ months }`): activation date + months x 28 days. */
export function planEndDate(start, option) {
  return addDays(start, planDays(option.months));
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "04 Dec 2026" (DD Mon YYYY). A fixed list is used because some locales spell September "Sept". */
export function formatPlanDate(date) {
  const day = String(date.getDate()).padStart(2, '0');
  return `${day} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** Machine-readable local date for <time dateTime>: "2027-01-05". */
export function isoDate(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}
