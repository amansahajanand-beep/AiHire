import { apiGet, apiPutJson } from './client';

/** Saved ON/OFF choices for the signed-in user: { [agentId]: boolean }. Agents never switched are not included. */
export const fetchAutomationSettings = async () => (await apiGet('/api/automation/agents'))?.agents || {};

/** Save one agent's ON/OFF choice. Resolves with the value the server stored. */
export const saveAutomationSetting = async (agentId, enabled) =>
  (await apiPutJson(`/api/automation/agents/${encodeURIComponent(agentId)}`, { enabled })).enabled;
