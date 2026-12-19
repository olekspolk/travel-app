// Clock times as the app shows them on every device (docs/specs/search.md, Examples). Hermes on
// iOS formats times with the system's own patterns ("8:00 AM"), so the app doesn't use Intl here.

import { formatClockTime } from './format';

test.each([
  ['2027-01-15T08:00:00-05:00', '8:00 a.m.'],
  ['2027-01-15T10:25:00-08:00', '10:25 a.m.'],
  ['2027-01-15T12:55:00-08:00', '12:55 p.m.'],
  ['2027-01-16T00:20:00-08:00', '12:20 a.m.'],
  ['2027-01-15T23:05:00-08:00', '11:05 p.m.'],
])('shows %s as %s in English', (time, shown) => {
  expect(formatClockTime(time, 'en-CA')).toBe(shown);
});

test.each([
  ['2027-01-15T08:00:00-05:00', '8 h 00'],
  ['2027-01-15T23:05:00-08:00', '23 h 05'],
  ['2027-01-16T00:30:00-08:00', '0 h 30'],
])('shows %s as %s in French', (time, shown) => {
  expect(formatClockTime(time, 'fr-CA')).toBe(shown);
});
