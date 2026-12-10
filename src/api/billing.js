import { apiGet, apiPostJson } from './client';

/** Invoices for the signed-in account, newest first. */
export const fetchInvoices = () => apiGet('/api/billing/invoices');

/** Local testing only: the server accepts this when ALLOW_TEST_PURCHASES=true. Replace with the payment step later. */
/** Local testing only (ALLOW_TEST_PURCHASES=true): Advanced Intelligence on its own; the plan is not renewed or changed. */
export const testPurchaseAddon = () => apiPostJson('/api/billing/test-purchase-addon', {});

export const testPurchase = ({ planId, months, advanced }) =>
  apiPostJson('/api/billing/test-purchase', { plan_id: planId, months, advanced });
