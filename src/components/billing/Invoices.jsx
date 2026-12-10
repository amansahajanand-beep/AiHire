import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { fetchInvoices } from '../../api/billing';
import { formatPlanDate } from '../../utils/planDuration';
import { extraProfilePrice } from './ExtraProfiles';

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// The API sends naive UTC timestamps; they are all midnight/date values, so read them as plain dates.
const day = (iso) => formatPlanDate(new Date(`${String(iso).slice(0, 10)}T00:00:00`));

const TYPE_LABEL = { subscription: 'Subscription Invoice', extra: 'Extra Profiles Invoice', addon: 'Add-on Invoice' };
const STATUS_STYLE = {
  Paid: { chip: 'bg-emerald-50 text-emerald-700', pill: '#d1fae5;color:#065f46' },
  Pending: { chip: 'bg-amber-50 text-amber-700', pill: '#fef3c7;color:#92400e' },
  Failed: { chip: 'bg-rose-50 text-rose-700', pill: '#ffe4e6;color:#9f1239' },
  Preview: { chip: 'bg-slate-100 text-slate-600', pill: '#e2e8f0;color:#475569' },
};
const statusOf = (raw) => {
  const s = String(raw || '').toLowerCase();
  return s === 'paid' ? 'Paid' : s === 'failed' ? 'Failed' : 'Pending'; // anything not confirmed paid is never shown as Paid
};

/*
 * Turns the invoice records the server returns into separate history entries. Every figure comes from the record itself.
 *  - A subscription entry holds the plan and, when the record says it was bought (`advanced`), Advanced Intelligence. It never holds
 *    Extra Profile Screenings.
 *  - An Extra Profiles entry exists only for a record that carries extra-profile data (`extra_profiles` = quantity, optionally
 *    `extra_profile_price`). A record with no plan period (months 0) is that entry alone; a record that also has a plan period is
 *    split in two, and the extra entry takes the number `<number>-EP` so the two never share one.
 * The server does not send extra-profile data today, so none of these entries can appear for real yet.
 */
export function invoiceEntries(list = []) {
  const entries = [];
  for (const inv of list) {
    const status = statusOf(inv.status);
    const base = { date: inv.created_at, status, inv };
    const qty = Number(inv.extra_profiles);
    const hasPlan = Number(inv.months) > 0;
    if (hasPlan) {
      const rows = [[`${inv.plan_name} plan, ${inv.months} months (${day(inv.period_start)} to ${day(inv.period_end)})`, Number(inv.subtotal)]];
      if (Number(inv.discount)) rows.push(['Duration discount', -Number(inv.discount)]);
      if (inv.advanced === true || Number(inv.add_on) > 0) rows.push(['Advanced Intelligence add-on (30 days)', Number(inv.add_on)]);
      entries.push({ ...base, key: inv.id, number: inv.number, type: 'subscription', rows, total: rows.reduce((t, r) => t + r[1], 0) });
    }
    if (!hasPlan && !(qty > 0) && (inv.advanced === true || Number(inv.add_on) > 0)) {
      // Advanced Intelligence bought on its own: no plan period, just the add-on and its 30 days.
      const rows = [[`Advanced Intelligence add-on (30 days: ${day(inv.period_start)} to ${day(inv.period_end)})`, Number(inv.add_on)]];
      entries.push({ ...base, key: inv.id, number: inv.number, type: 'addon', rows, total: Number(inv.add_on) });
    }
    if (qty > 0) {
      const price = Number(inv.extra_profile_price) || extraProfilePrice(inv.plan_id) || 0;
      entries.push({ ...base, key: `${inv.id}-ep`, number: hasPlan ? `${inv.number}-EP` : inv.number, type: 'extra', extra: { qty, price }, total: qty * price });
    }
  }
  return entries;
}

function invoiceHtml(e) {
  const inv = e.inv;
  const b = inv.bill_to || {};
  const place = [b.city, b.country].filter(Boolean).join(', ');
  const st = STATUS_STYLE[e.status];
  const paid = e.status === 'Paid';
  const head = e.type === 'extra' ? '<tr><th>Description</th><th class="n">Quantity</th><th class="n">Unit price</th><th class="n">Amount</th></tr>' : '<tr><th>Description</th><th class="n">Amount</th></tr>';
  const body =
    e.type === 'extra'
      ? `<tr><td>Extra Profile Screenings (${esc(inv.plan_name)} plan)</td><td class="n">${e.extra.qty}</td><td class="n">${e.extra.price ? inr(e.extra.price) : '-'}</td><td class="n">${e.extra.price ? inr(e.total) : '-'}</td></tr>`
      : e.rows.map(([d, a]) => `<tr><td>${esc(d)}</td><td class="n">${a < 0 ? '-' : ''}${inr(Math.abs(a))}</td></tr>`).join('');
  const span = e.type === 'extra' ? 3 : 1;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(TYPE_LABEL[e.type])} ${esc(e.number)}</title>
<style>body{font:14px/1.5 Inter,Arial,sans-serif;color:#0f172a;max-width:760px;margin:40px auto;padding:0 24px}
h1{font-size:26px;margin:0}.muted{color:#64748b}.top{display:flex;justify-content:space-between;gap:24px}
table{width:100%;border-collapse:collapse;margin-top:28px}th,td{padding:10px 0;border-bottom:1px solid #e2e8f0;text-align:left}
.n{text-align:right}.total td{font-weight:700;font-size:16px;border-bottom:0}
.badge{display:inline-block;padding:2px 10px;border-radius:99px;background:${st.pill};font-size:12px;font-weight:600}
.preview{margin-top:18px;padding:10px 14px;border:1px dashed #94a3b8;border-radius:8px;color:#475569;font-weight:600}
@media print{body{margin:0}}</style></head><body>
<div class="top"><div><h1>HireScop</h1><div class="muted">AI Recruitment Software</div></div>
<div style="text-align:right"><h1>${esc(TYPE_LABEL[e.type])}</h1><div>${esc(e.number)}</div><div class="muted">Purchase date: ${day(e.date)}</div><span class="badge">${esc(e.status)}</span></div></div>
${e.preview ? '<div class="preview">PREVIEW ONLY: sample data for the screen design. This is not a real invoice and no payment was made.</div>' : ''}
<p style="margin-top:32px" class="muted">Billed to</p>
<div><strong>${esc(b.company || b.name)}</strong>${b.company ? `<br>${esc(b.name)}` : ''}<br>${esc(b.email)}${place ? `<br>${esc(place)}` : ''}<br><span class="muted">Client ID: ${esc(b.client_id)}</span></div>
<table><thead>${head}</thead><tbody>${body}
<tr class="total"><td colspan="${span}">${paid ? 'Total paid' : 'Total'} (${esc(inv.currency || 'INR')})</td><td class="n">${inr(e.total)}</td></tr></tbody></table>
<script>window.onload=function(){window.print()}</script></body></html>`;
}

function download(e) {
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.open();
  w.document.write(invoiceHtml(e));
  w.document.close();
}

/*
 * Development-only sample (needs `?invoicePreview=<quantity>` and a dev build, never present in production): one Extra Profiles entry built
 * from in-memory data, to see the screen design before the server can produce real ones. It is labelled as a preview, its status is
 * "Preview" (not Paid) and nothing is saved or sent anywhere.
 */
function previewEntry(items) {
  const param = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('invoicePreview') : null;
  if (param === null) return null;
  const qty = Math.min(Math.max(Math.trunc(Number(param)) || 3, 1), 1000); // `?invoicePreview=4` previews 4 profiles; bare flag = 3
  const last = items?.[0];
  const price = last && extraProfilePrice(last.plan_id);
  if (!last || !price) return null;
  return {
    key: 'preview-extra',
    number: 'PREVIEW-EXTRA',
    type: 'extra',
    preview: true,
    status: 'Preview',
    date: last.created_at,
    inv: { ...last, currency: 'INR' },
    extra: { qty, price },
    total: qty * price,
  };
}

/** Invoice history: number, type, purchase date, status and a download button. No prices or breakdowns on the cards. */
export default function Invoices({ panelClass, reloadKey = 0 }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    fetchInvoices()
      .then((d) => live && setItems(d))
      .catch((e) => live && setError(e.message || 'Could not load invoices.'));
    return () => {
      live = false;
    };
  }, [reloadKey]);

  const entries = items ? invoiceEntries(items) : [];
  const preview = items ? previewEntry(items) : null;
  const shown = preview ? [...entries, preview] : entries;

  return (
    <section id="invoices" className="scroll-mt-6">
      <h2 className="text-[14px] font-semibold tracking-tight text-slate-900">Invoices</h2>
      <p className="text-[11px] text-slate-500 mt-1">An invoice is created for every plan or extra-profile purchase.</p>
      <div className={`${panelClass} mt-4`}>
        {error ? (
          <p className="text-sm text-slate-500 py-6 text-center">{error}</p>
        ) : items === null ? (
          <p className="text-sm text-slate-400 py-6 text-center">Loading invoices...</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No invoices yet. They appear here after you purchase a plan.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {shown.map((e) => (
              <li key={e.key} data-invoice={e.number} data-invoice-type={e.type} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 sm:px-5 py-3.5">
                <span className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1 basis-40 leading-tight">
                  <span className="flex flex-wrap items-center gap-2">
                    <span data-invoice-number className="text-[13px] font-semibold text-slate-900">{e.number}</span>
                    <span data-invoice-status className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[e.status].chip}`}>{e.status}</span>
                  </span>
                  <span data-invoice-meta className="block text-[11px] text-slate-500 mt-0.5">
                    {TYPE_LABEL[e.type]} · {day(e.date)}
                    {e.preview && <span className="ml-1.5 font-semibold text-indigo-600">· UI preview, not a real invoice</span>}
                  </span>
                </span>
                <button type="button" onClick={() => download(e)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Download className="w-3.5 h-3.5" strokeWidth={2} /> Download Invoice
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
