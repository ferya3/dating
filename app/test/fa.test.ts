import test from 'node:test';
import assert from 'node:assert/strict';
import { ageOf, day, fa, jalaliToIso, latin } from '../src/lib/fa.ts';

test('Jalali birth dates convert exactly', () => {
  assert.equal(jalaliToIso(1375, 1, 1), '1996-03-20');
  assert.equal(jalaliToIso(1399, 12, 30), '2021-03-20', 'leap year');
  assert.equal(jalaliToIso(1400, 12, 30), null, 'not a leap year');
  assert.equal(jalaliToIso(1375, 7, 31), null);
  assert.equal(jalaliToIso(1375, 13, 1), null);
  assert.equal(jalaliToIso(1375, 1, 0), null);
});
test('digits go both ways', () => { assert.equal(fa('a10'), 'a۱۰'); assert.equal(latin('۱۲٣'), '123'); });
test('age and day names', () => {
  assert.equal(ageOf('2008-12-26', new Date('2026-12-25T10:00:00Z')), 17);
  const now = new Date(2026, 11, 26, 12);
  assert.equal(day(new Date(2026, 11, 26, 1), now), 'امروز');
  assert.equal(day(new Date(2026, 11, 25, 23), now), 'دیروز');
  assert.equal(day(new Date(2026, 11, 21), now), '۳۰ آذر');
});
