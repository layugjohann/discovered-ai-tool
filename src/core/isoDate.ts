import type { IsoDate } from './types';

const MS_PER_DAY = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Whole days since 1970-01-01 for an IsoDate, using UTC so DST never shifts the count. */
export function isoToDayNumber(date: IsoDate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Expected a YYYY-MM-DD date, got "${date}"`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY;
}

export function dayNumberToIso(day: number): IsoDate {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `from` is later). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return isoToDayNumber(to) - isoToDayNumber(from);
}

/** The Monday on or before the given date. */
export function mondayOf(date: IsoDate): IsoDate {
  const day = isoToDayNumber(date);
  const weekday = new Date(day * MS_PER_DAY).getUTCDay(); // 0 = Sunday
  return dayNumberToIso(day - ((weekday + 6) % 7));
}

/** e.g. "Mon 30 Nov 2026". */
export function formatLongDate(date: IsoDate): string {
  const d = new Date(isoToDayNumber(date) * MS_PER_DAY);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
