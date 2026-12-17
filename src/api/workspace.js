import { apiGet, apiPostJson, apiDelete } from './client';
import { setAuthSession } from './config';

/** { workspace, can_manage, seats_max, seats_used, members: [{id,name,email,role,is_owner}], invites: [{id,email,role,expires_at}] } */
export const fetchWorkspaceMembers = () => apiGet('/api/workspace/members');

/** Creates (or re-sends) an invitation: { invite, email_sent, message, accept_url? } (accept_url only when the email failed). */
export const inviteUser = ({ email, role }) => apiPostJson('/api/workspace/invites', { email, role });

export const cancelInvite = (id) => apiDelete(`/api/workspace/invites/${encodeURIComponent(id)}`);
export const removeMember = (id) => apiDelete(`/api/workspace/members/${encodeURIComponent(id)}`);

/** Public: what the emailed link is for, { email, role, workspace, invited_by }. */
export const previewInvite = (token) => apiGet(`/api/workspace/invites/preview?token=${encodeURIComponent(token)}`);

/** Public: creates the account, starts the session, and returns { access_token, user }. */
export async function acceptInvite({ token, name, password }) {
  const data = await apiPostJson('/api/workspace/invites/accept', { token, name, password });
  setAuthSession(data);
  return data;
}
