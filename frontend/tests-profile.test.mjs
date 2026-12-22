import test from 'node:test';
import assert from 'node:assert/strict';
import { isSuperAdmin } from './convex/adminPolicy.ts';
import { reminderDue } from './convex/eventClock.ts';

test('admin requires both the designated role identity and verified email',()=>{
  assert.equal(isSuperAdmin(null),false);
  assert.equal(isSuperAdmin({email:'other@example.com',emailVerified:true}),false);
  assert.equal(isSuperAdmin({email:'riderezzy@gmail.com',emailVerified:false}),false);
  assert.equal(isSuperAdmin({email:'RIDEREZZY@gmail.com',emailVerified:true}),true);
});
test('reminders use venue time and avoid post-event delivery',()=>{
  assert.equal(reminderDue('2027-01-09','19:30','Africa/Lagos',Date.parse('2027-01-08T09:00:00Z'),'dayBefore'),true);
  assert.equal(reminderDue('2027-01-09','19:30','Africa/Lagos',Date.parse('2027-01-09T20:00:00Z'),'eventDay'),false);
});

