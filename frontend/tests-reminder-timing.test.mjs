import test from 'node:test';
import assert from 'node:assert/strict';
import { localReminderDue } from './convex/eventClock.ts';

test('reminders use event start and two slots on the venue calendar day',()=>{
  const due=(at,kind)=>localReminderDue('2027-01-09','19:30','Africa/Lagos','America/New_York',Date.parse(at),kind);
  assert.equal(due('2027-01-06T18:30:00Z','threeDays'),true);
  assert.equal(due('2027-01-06T09:00:00Z','threeDays'),false);
  assert.equal(due('2027-01-08T18:30:00Z','dayBefore'),true);
  assert.equal(due('2027-01-09T08:00:00Z','eventDayMorning'),true);
  assert.equal(due('2027-01-09T18:30:00Z','eventDay'),true);
  assert.equal(due('2027-01-09T19:00:00Z','eventDay'),false);
});
test('early events get a same-day reminder before starting',()=>{
  assert.equal(localReminderDue('2027-01-09','07:00','Africa/Lagos','UTC',Date.parse('2027-01-09T05:00:00Z'),'eventDayMorning'),true);
});
