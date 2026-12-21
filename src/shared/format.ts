import type { Price } from '@travel-app/contract';

import type { Locale } from '@/i18n';

const MINUTES_PER_DAY = 24 * 60;

/** "$389", "$455.50", "389 $": cents only when there are some. */
export function formatPrice({ amount, currency }: Price, locale: Locale): string {
  const digits = amount % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount / 100);
}

/**
 * The date and the time on the clock at the airport, read from an ISO 8601 time with the
 * airport's offset ("2027-01-15T08:00:00-05:00"), as minutes since 1970-01-01 on that clock.
 */
function clockMinutes(isoWithOffset: string): number {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(isoWithOffset);
  if (!parts) throw new Error(`Not an ISO 8601 time: ${isoWithOffset}`);
  const [, year, month, day, hours, minutes] = parts.map(Number);
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hours, minutes) / 60_000;
}

/** "8:00 a.m." or "8 h 00": the time on the airport's clock, the same on every device. */
export function formatClockTime(isoWithOffset: string, locale: Locale): string {
  return clockText(clockMinutes(isoWithOffset) % MINUTES_PER_DAY, locale);
}

/** "2:32 p.m." or "14 h 32": the time on this device's clock at that instant. */
export function formatDeviceTime(instant: number, locale: Locale): string {
  const date = new Date(instant);
  return clockText(date.getHours() * 60 + date.getMinutes(), locale);
}

function clockText(minutesOfDay: number, locale: Locale): string {
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = String(minutesOfDay % 60).padStart(2, '0');
  if (locale === 'fr-CA') return `${hours} h ${minutes}`;
  const halfDayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${halfDayHours}:${minutes} ${hours < 12 ? 'a.m.' : 'p.m.'}`;
}

/** How many calendar days after the departure, each on its own airport's clock, a flight lands. */
export function daysLater(departure: string, arrival: string): number {
  const dayOf = (iso: string) => Math.floor(clockMinutes(iso) / MINUTES_PER_DAY);
  return dayOf(arrival) - dayOf(departure);
}

/** "Fri, Jan 15" or "ven. 15 janv." for a date such as "2027-01-15". */
export function formatDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(clockMinutes(`${date}T00:00`) * 60_000);
}
