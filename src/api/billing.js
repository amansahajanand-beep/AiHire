import { apiGet, apiPostJson } from './client';

/** Tells parts of the page that stay open (the sidebar button, the locks) to read the invoices again. */
export const BILLING_UPDATED = 'hireai:billing-updated';
const announcePurchase = (result) => {
  window.dispatchEvent(new Event(BILLING_UPDATED));
  return result;
};

/** Invoices for the signed-in account, newest first. */
export const fetchInvoices = () => apiGet('/api/billing/invoices');

/** Local testing only: the server accepts this when ALLOW_TEST_PURCHASES=true. Replace with the payment step later. */
/** Local testing only (ALLOW_TEST_PURCHASES=true): Advanced Intelligence on its own; the plan is not renewed or changed. */
export const testPurchaseAddon = () => apiPostJson('/api/billing/test-purchase-addon', {}).then(announcePurchase);

export const testPurchase = ({ planId, months, advanced }) =>
  apiPostJson('/api/billing/test-purchase', { plan_id: planId, months, advanced }).then(announcePurchase);
