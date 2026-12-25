import { apiGet, apiPostJson } from './client';

/*
 * Admin Panel API (Super Admin only; the server answers 403 to anyone else, whatever this UI shows). Read-only, apart from recording an Enterprise invoice.
 */

export const fetchAdminOverview = () => apiGet('/api/admin/overview');

/** One page of accounts. Filtering, sorting and paging all happen on the server. */
export function fetchAdminUsers({ q = '', plan = 'all', status = 'all', account = 'all', accountType = 'all', sort = 'created_at', order = 'desc', page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({ plan, status, account, account_type: accountType, sort, order, page: String(page), page_size: String(pageSize) });
  if (q.trim()) params.set('q', q.trim());
  return apiGet(`/api/admin/users?${params.toString()}`);
}

/** One page of login activity. dateFrom / dateTo are UTC calendar days (YYYY-MM-DD), applied to the login time. */
export function fetchAdminSessions({ q = '', userId = '', status = 'all', dateFrom = '', dateTo = '', sort = 'login', order = 'desc', page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({ status, sort, order, page: String(page), page_size: String(pageSize) });
  if (q.trim()) params.set('q', q.trim());
  if (userId) params.set('user_id', userId);
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);
  return apiGet(`/api/admin/sessions?${params.toString()}`);
}

export const fetchAdminUser = (id) => apiGet(`/api/admin/users/${encodeURIComponent(id)}`);

/** Records a paid Enterprise invoice for a workspace owner and activates the plan. start_date is YYYY-MM-DD. */
export const createEnterpriseInvoice = (id, body) => apiPostJson(`/api/admin/users/${encodeURIComponent(id)}/enterprise-invoice`, body);
