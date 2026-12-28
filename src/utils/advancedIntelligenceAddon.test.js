import test from 'node:test';
import assert from 'node:assert/strict';
import { addonsFromInvoices } from './advancedIntelligenceAddon.js';

const invoice = (overrides = {}) => ({
  status: 'Paid',
  advanced: true,
  plan_id: 'starter',
  period_start: '2025-01-01T00:00:00',
  period_end: '2025-04-01T00:00:00',
  advanced_expires_at: '2025-01-31T00:00:00',
  advanced_checked_at: '2025-01-15T00:00:00',
  advanced_active: true,
  number: 'HS-2025-000001',
  ...overrides,
});

test('active Starter add-on stays disabled according to backend status', () => {
  const [addon] = addonsFromInvoices([invoice()], new Date('2025-02-01T00:00:00'));
  assert.equal(addon.active, true);
  assert.equal(addon.renewalDelayMs, 16 * 24 * 60 * 60 * 1000);
});

test('expired Starter add-on becomes eligible for renewal according to backend status', () => {
  const [addon] = addonsFromInvoices(
    [invoice({ advanced_active: false })],
    new Date('2025-01-15T00:00:00'),
  );
  assert.equal(addon.active, false);
});

test('Growth add-on uses the backend active state and plan-specific invoice price', () => {
  const [addon] = addonsFromInvoices([
    invoice({ plan_id: 'growth', add_on: 199 }),
  ]);
  assert.equal(addon.active, true);
  assert.equal(addon.price, 199);
});

test('expired Growth add-on is eligible for renewal according to backend status', () => {
  const [addon] = addonsFromInvoices([
    invoice({ plan_id: 'growth', add_on: 199, advanced_active: false }),
  ]);
  assert.equal(addon.active, false);
  assert.equal(addon.price, 199);
});
