import test from 'node:test';
import assert from 'node:assert/strict';
import { canViewStatus, statusExpiresAt, STATUS_LIFETIME_MS } from './chatPolicy.mjs';

const status = (audience, people = []) => ({ owner: 'owner-1', audience, people });

test('status expires exactly 24 hours after it is created', () => {
  assert.equal(statusExpiresAt(1000), 1000 + 24 * 60 * 60 * 1000);
  assert.equal(STATUS_LIFETIME_MS, 24 * 60 * 60 * 1000);
});

test('connections can view connection-only status and strangers cannot', () => {
  assert.equal(canViewStatus(status('connections'), 'friend', { connected: true, blocked: false }), true);
  assert.equal(canViewStatus(status('connections'), 'stranger', { connected: false, blocked: false }), false);
});

test('selected audience includes only selected connections', () => {
  const item = status('selected', ['friend']);
  assert.equal(canViewStatus(item, 'friend', { connected: true, blocked: false }), true);
  assert.equal(canViewStatus(item, 'other-friend', { connected: true, blocked: false }), false);
});

test('excluded audience hides a selected connection', () => {
  const item = status('exclude', ['excluded']);
  assert.equal(canViewStatus(item, 'friend', { connected: true, blocked: false }), true);
  assert.equal(canViewStatus(item, 'excluded', { connected: true, blocked: false }), false);
});

test('blocked people cannot view status, including their own relationship path', () => {
  assert.equal(canViewStatus(status('connections'), 'friend', { connected: true, blocked: true }), false);
});
