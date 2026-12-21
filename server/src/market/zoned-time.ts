/** One formatter per time zone: building one costs far more than using it. */
const offsetFormats = new Map<string, Intl.DateTimeFormat>();

function offsetFormatOf(timeZone: string) {
  const format =
    offsetFormats.get(timeZone) ??
    new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' });
  offsetFormats.set(timeZone, format);
  return format;
}

/** Minutes the time zone is ahead of UTC at that instant: -300 for Toronto in January. */
function offsetMinutes(instant: Date, timeZone: string): number {
  const name = offsetFormatOf(timeZone)
    .formatToParts(instant)
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '');
  if (!match) return 0;
  const [, sign, hours, minutes] = match;
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
}

/** The instant a wall-clock time happens in a time zone: 2027-01-15 08:00 in Toronto is 13:00Z. */
export function instantOf(date: string, time: string, timeZone: string): Date {
  const wallClock = Date.parse(`${date}T${time}:00Z`);
  const first = wallClock - offsetMinutes(new Date(wallClock), timeZone) * 60_000;
  return new Date(wallClock - offsetMinutes(new Date(first), timeZone) * 60_000);
}

/** ISO 8601 with the time zone's offset: 2027-01-15T18:25:00Z in Vancouver is 2027-01-15T11:25:00-07:00. */
export function localIso(instant: Date, timeZone: string): string {
  const offset = offsetMinutes(instant, timeZone);
  const wallClock = new Date(instant.getTime() + offset * 60_000).toISOString().slice(0, 19);
  const sign = offset < 0 ? '-' : '+';
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  return `${wallClock}${sign}${hours}:${minutes}`;
}

/** The date in a time zone at that instant, as YYYY-MM-DD. */
export function localDate(instant: Date, timeZone: string): string {
  return localIso(instant, timeZone).slice(0, 10);
}
