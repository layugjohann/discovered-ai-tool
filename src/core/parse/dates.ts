// Reads Status Dates into IsoDate strings without using JS Date (no timezone surprises).
import type { IsoDate } from '../types';

export type SlashOrder = 'MDY' | 'DMY';

/** How slash dates are read for one file. */
export interface DateReading {
  /** 'mixed' = the file proves both orders; each date is read by whichever order is valid. */
  order: SlashOrder | 'mixed';
  /** Order used for slash dates nothing in the file can settle. */
  fallback: SlashOrder;
  /** True when nothing in the file showed the order, so `fallback` was assumed. */
  assumed: boolean;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const SLASH = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const WORDY = /^(\d{1,2})\s+([a-z]+)\.?,?\s+(\d{4})$/i;

function monthFromWord(word: string): number | null {
  const w = word.toLowerCase();
  const full = MONTH_NAMES.indexOf(w);
  if (full >= 0) return full + 1;
  if (w === 'sept') return 9;
  const short = MONTHS.indexOf(w);
  return short >= 0 ? short + 1 : null;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function toIso(year: number, month: number, day: number): IsoDate | null {
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** The two parts of a well-formed slash date, or null. */
function slashParts(raw: string): [number, number, number] | null {
  const m = SLASH.exec(raw.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Decides once per file how to read slash dates, following the Spec's rule. */
export function decideSlashOrder(raws: string[], fallback: SlashOrder): DateReading {
  let dayFirstSeen = false;
  let monthFirstSeen = false;
  for (const raw of raws) {
    const parts = slashParts(raw);
    if (!parts) continue;
    const [a, b, year] = parts;
    // Only a date that is valid in one order is evidence for it; "13/13/2026" proves nothing.
    if (a > 12 && toIso(year, b, a)) dayFirstSeen = true;
    if (b > 12 && toIso(year, a, b)) monthFirstSeen = true;
  }
  if (dayFirstSeen && monthFirstSeen) return { order: 'mixed', fallback, assumed: false };
  if (dayFirstSeen) return { order: 'DMY', fallback, assumed: false };
  if (monthFirstSeen) return { order: 'MDY', fallback, assumed: false };
  return { order: fallback, fallback, assumed: true };
}

/** True when a slash date could be read either way (both parts 12 or under). */
export function isAmbiguousSlashDate(raw: string): boolean {
  const parts = slashParts(raw);
  return parts !== null && parts[0] <= 12 && parts[1] <= 12 && parts[0] !== parts[1];
}

/** Reads one Status Date. Returns null when blank or unreadable. */
export function readDate(raw: string, reading: DateReading): IsoDate | null {
  const text = raw.trim();
  if (text === '') return null;

  const iso = ISO.exec(text);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const wordy = WORDY.exec(text);
  if (wordy) {
    const month = monthFromWord(wordy[2]);
    return month === null ? null : toIso(Number(wordy[3]), month, Number(wordy[1]));
  }

  const parts = slashParts(text);
  if (parts) {
    const [a, b, year] = parts;
    const mdy = () => toIso(year, a, b);
    const dmy = () => toIso(year, b, a);
    if (reading.order === 'MDY') return mdy();
    if (reading.order === 'DMY') return dmy();
    if (a > 12) return dmy();
    if (b > 12) return mdy();
    return reading.fallback === 'MDY' ? mdy() : dmy();
  }

  return null;
}

/** "2026-11-30" → "30 Nov 2026", for Data Check messages. */
export function displayDate(iso: IsoDate): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${SHORT_MONTHS[month - 1]} ${year}`;
}
