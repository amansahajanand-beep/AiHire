import { ADDON_DAYS, addDays } from './planDuration.js';

const day = (iso) => new Date(`${String(iso).slice(0, 10)}T00:00:00`);

const utcTimestamp = (value) => {
  if (!value) return null;
  const timestamp = String(value).replace(' ', 'T');
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp) ? timestamp : `${timestamp}Z`;
  const result = Date.parse(normalized);
  return Number.isFinite(result) ? result : null;
};

/** Paid Advanced Intelligence invoices, newest purchase first, with status from the billing API when available. */
export function addonsFromInvoices(invoices = [], today = new Date()) {
  const paid = invoices.filter((i) => String(i.status).toLowerCase() === 'paid' && i.advanced === true);
  paid.sort((a, b) => String(b.period_start).localeCompare(String(a.period_start)));
  const seen = new Set();
  const list = [];
  for (const inv of paid) {
    const id = 'advanced-intelligence';
    if (seen.has(id)) continue;
    seen.add(id);
    const price = Number(inv.add_on) > 0 ? Number(inv.add_on) : null;
    const start = day(inv.period_start);
    const end = inv.advanced_expires_at ? day(inv.advanced_expires_at) : addDays(start, ADDON_DAYS);
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const active = typeof inv.advanced_active === 'boolean'
      ? inv.advanced_active
      : todayStart >= start && todayStart < end;
    const expiresAt = utcTimestamp(inv.advanced_expires_at);
    const checkedAt = utcTimestamp(inv.advanced_checked_at);
    list.push({
      id,
      price,
      start,
      end,
      active,
      renewalDelayMs: expiresAt != null && checkedAt != null ? expiresAt - checkedAt : null,
      invoice: inv.number,
    });
  }
  return list;
}
