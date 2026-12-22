// Run from the project folder with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { FEED, planDay, localNow, publicName, toCents } from '../functions/_lib/feeding.js';

const noon = new Date('2026-12-22T20:00:00Z'); // Tuesday 12 pm in Los Angeles
const cfg = { ...FEED, portionsPerDay: 4, feedDays: [0, 1, 2, 3, 4, 5, 6] };

test('the day follows Los Angeles, not UTC', () => {
  assert.deepEqual(localNow(new Date('2026-12-23T05:00:00Z')), { day: '2026-12-22', hour: 21 });
  assert.deepEqual(localNow(new Date('2026-07-01T07:30:00Z')), { day: '2026-07-01', hour: 0 });
});
test('tips fill today, then later days', () => {
  assert.equal(planDay(0, 0, noon, cfg), 'today');
  assert.equal(planDay(3, 0, noon, cfg), 'today');
  assert.equal(planDay(4, 0, noon, cfg), 'tomorrow');
  assert.equal(planDay(0, 4, noon, cfg), 'tomorrow');
  assert.equal(planDay(8, 0, noon, cfg), 'Thursday, Dec 24');
  assert.equal(planDay(32, 0, noon, cfg), null);
});
test('late tips and rest days move on', () => {
  assert.equal(planDay(0, 0, new Date('2026-12-23T04:30:00Z'), cfg), 'tomorrow');
  assert.equal(planDay(0, 0, noon, { ...cfg, feedDays: [4] }), 'Thursday, Dec 24');
});
test('names are safe to show on stream', () => {
  assert.equal(publicName('Maya', true), 'Maya');
  assert.equal(publicName('Maya', false), 'A shrimp fan');
  assert.equal(publicName('buy at spam.com', true), 'A shrimp fan');
  assert.equal(publicName('Мар\u202Eія', true), 'Мар ія');
  assert.equal(Array.from(publicName('🦐'.repeat(40), true)).length, 24);
});
test('amounts are read exactly', () => {
  assert.equal(toCents('3.00'), 300);
  assert.equal(toCents('19.99'), 1999);
  for (const x of ['-3', '3e5', '', null, 'NaN']) assert.equal(toCents(x), null);
});
