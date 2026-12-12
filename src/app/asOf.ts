import type { IsoDate } from '../core';

/** The three ways the Office Manager can set the As-of Date. */
export type AsOfChoice = { kind: 'newest' } | { kind: 'today' } | { kind: 'picked'; date: IsoDate };

export interface AsOf {
  date: IsoDate;
  /** Why this date, e.g. "newest Status Date in your file". */
  why: string;
}

/** Turns the Office Manager's choice into a date. With no dates in the file, "newest" falls back to today. */
export function resolveAsOf(choice: AsOfChoice, newestStatusDate: IsoDate | null, today: IsoDate): AsOf {
  switch (choice.kind) {
    case 'picked':
      return { date: choice.date, why: 'the date you picked' };
    case 'today':
      return { date: today, why: 'today' };
    case 'newest':
      return newestStatusDate
        ? { date: newestStatusDate, why: 'newest Status Date in your file' }
        : { date: today, why: 'today, because your file has no dates' };
  }
}
