// Date ranges for the Hiring Activity page. Days are IST calendar days (UTC+5:30, no daylight saving), the same calendar
// the feed groups its days by, so "Today" here is exactly the day heading at the top of the feed.

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const RANGE_OPTIONS = [
  { id: 'all', label: 'All time' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'purchase', label: 'Since purchase' },
  { id: 'custom', label: 'Custom dates' },
];

/** The UTC instant at which the IST day containing `date` begins. */
const istDayStart = (date) => new Date(Math.floor((date.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS);
const istDayEnd = (date) => new Date(istDayStart(date).getTime() + DAY_MS - 1);

/** Start of the IST week (Monday) containing `date`. */
function istWeekStart(date) {
  const days = Math.floor((date.getTime() + IST_OFFSET_MS) / DAY_MS);
  const sinceMonday = (days + 3) % 7; // 1970-01-01 was a Thursday, so day 0 is 3 days after a Monday
  return new Date(istDayStart(date).getTime() - sinceMonday * DAY_MS);
}

/** Start of the IST month containing `date`. */
function istMonthStart(date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_OFFSET_MS);
}

/** A server timestamp such as "2026-12-01T00:00:00" has no zone; ours are UTC. */
export const parseUtc = (value) => {
  if (!value) return null;
  const text = String(value);
  const d = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(text) ? text : `${text}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * The { from, to } (UTC ISO strings, either may be null = open) for a range id. "Today", "This week", "This month" and
 * "Since purchase" all end at the end of today. `purchaseDate` is when the current plan was bought (null if never).
 */
export function rangeBounds(id, { now = new Date(), purchaseDate = null, customFrom = '', customTo = '' } = {}) {
  const endOfToday = istDayEnd(now);
  let from = null;
  let to = null;
  if (id === 'today') {
    from = istDayStart(now);
    to = endOfToday;
  } else if (id === 'week') {
    from = istWeekStart(now);
    to = endOfToday;
  } else if (id === 'month') {
    from = istMonthStart(now);
    to = endOfToday;
  } else if (id === 'purchase' && purchaseDate) {
    from = istDayStart(purchaseDate);
    to = endOfToday;
  } else if (id === 'custom') {
    // A date picked in the box is an IST calendar day: its first moment to its last.
    from = /^\d{4}-\d{2}-\d{2}$/.test(customFrom) ? new Date(`${customFrom}T00:00:00+05:30`) : null;
    to = /^\d{4}-\d{2}-\d{2}$/.test(customTo) ? new Date(`${customTo}T23:59:59.999+05:30`) : null;
    if (from && Number.isNaN(from.getTime())) from = null;
    if (to && Number.isNaN(to.getTime())) to = null;
  }
  return { from: from ? from.toISOString() : null, to: to ? to.toISOString() : null };
}

const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** "17 Dec 2026 - 17 Dec 2026" for a bounded range; null when no range is set (the caller shows its own label). */
export function rangeText({ from, to }) {
  if (from && to) return `${fmtDay(from)} - ${fmtDay(to)}`;
  if (from) return `From ${fmtDay(from)}`;
  if (to) return `Until ${fmtDay(to)}`;
  return null;
}
