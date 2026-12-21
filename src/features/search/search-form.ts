import type { Airport, Cabin, SearchQuery } from '@travel-app/contract';

/** What the traveller has chosen so far. Dates are "YYYY-MM-DD" on the device's calendar. */
export type SearchForm = {
  from: Airport | undefined;
  to: Airport | undefined;
  /** The day chosen; until there is one, the form searches tomorrow, whenever that is. */
  date: string | undefined;
  adults: number;
  cabin: Cabin;
};

export type AirportField = 'from' | 'to';

export type FormChange =
  | { kind: 'airport'; field: AirportField; airport: Airport }
  | { kind: 'swap' }
  | { kind: 'date'; date: string }
  | { kind: 'adults'; adults: number }
  | { kind: 'cabin'; cabin: Cabin };

/** "2027-01-15" for that day on the device's calendar. */
export function calendarDateOf(day: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** Noon of a "YYYY-MM-DD" day on the device's calendar, `days` later. */
export function noonOf(date: string, days = 0): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day + days, 12);
}

/** The form a search starts from: tomorrow, 1 adult, Economy, no airports. */
export const startingForm: SearchForm = {
  from: undefined,
  to: undefined,
  date: undefined,
  adults: 1,
  cabin: 'economy',
};

/**
 * The day the form searches, `today` being the device's date: the one chosen, or tomorrow if there
 * is none or it has passed.
 */
export function dateOf(form: SearchForm, today: string): string {
  const { date } = form;
  return date !== undefined && date >= today ? date : calendarDateOf(noonOf(today, 1));
}

export function changeForm(form: SearchForm, change: FormChange): SearchForm {
  switch (change.kind) {
    case 'airport':
      return { ...form, [change.field]: change.airport };
    case 'swap':
      return { ...form, from: form.to, to: form.from };
    case 'date':
      return { ...form, date: change.date };
    case 'adults':
      return { ...form, adults: change.adults };
    case 'cabin':
      return { ...form, cabin: change.cabin };
  }
}

/** The search the form asks for, once it names two different airports. */
export function searchOfForm(
  form: SearchForm,
  today: string,
): Omit<SearchQuery, 'currency'> | undefined {
  const { from, to, adults, cabin } = form;
  if (!from || !to || from.code === to.code) return undefined;
  return { from: from.code, to: to.code, date: dateOf(form, today), adults, cabin };
}
