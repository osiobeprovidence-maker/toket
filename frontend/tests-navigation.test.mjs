import test from 'node:test';
import assert from 'node:assert/strict';
import { primaryDestinationForPath, primaryDestinations } from './src/utils/navigation.ts';

test('primary navigation has exactly Chat, Tickets and Play', () => {
  assert.deepEqual(primaryDestinations, ['chat', 'tickets', 'play']);
});

test('direct and Circles links resolve into Chat without breaking ticket and Play links', () => {
  assert.equal(primaryDestinationForPath('/chat'), 'chat');
  assert.equal(primaryDestinationForPath('/circles?open=abc'), 'chat');
  assert.equal(primaryDestinationForPath('/wallet'), 'tickets');
  assert.equal(primaryDestinationForPath('/wallet/play'), 'play');
});
