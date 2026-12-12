/** Test-only: checks on the Data Check text the Office Manager reads. */
import { expect } from 'vitest';
import type { DataCheckEntry } from '../core/index';
import { sameLines } from '../core/parse/text';

/** One line list found in a text: the numbers it names, and how many more it counts without naming. */
export interface LineListPhrase {
  shown: number[];
  more: number;
}

/**
 * Every "line 5" / "lines 5 and 47" / "lines 2, 3 and 4" phrase in a text. A long list is cut short as
 * "lines 2, 3 and 5 more" (or "lines 2, 3, … and 5 more"); then `more` is 5 and 5 is not a line number.
 */
export function lineLists(text: string): LineListPhrase[] {
  return [...text.matchAll(/\blines? (\d+(?:(?:, | and )\d+)*)(?:,? … and (\d+) more\b| more\b)?/g)].map((m) => {
    const numbers = m[1].split(/, | and /).map(Number);
    if (m[2] !== undefined) return { shown: numbers, more: Number(m[2]) };
    // "lines 2, 3 and 5 more": the last number is the count, not a line.
    if (m[0].endsWith(' more') && numbers.length > 1) return { shown: numbers.slice(0, -1), more: numbers.at(-1)! };
    return { shown: numbers, more: 0 };
  });
}

/** True when a phrase names exactly `rows`, or starts naming them and counts the rest. */
export function repeatsLines({ shown, more }: LineListPhrase, rows: number[]): boolean {
  if (more === 0) return sameLines(shown, rows);
  const all = new Set(rows);
  return shown.every((n) => all.has(n)) && new Set(shown).size + more === all.size;
}

/**
 * The UI shows an entry's `rows` once, so no message or action may just repeat them; line numbers that
 * say something more (which line says what, which line was kept) are fine. And the Export has Lines, not rows.
 */
export function expectLineWording(entries: DataCheckEntry[]) {
  for (const e of entries) {
    for (const text of [e.message, e.action]) {
      expect(text, `${e.kind}: ${text}`).not.toMatch(/\brows?\b/i);
      if (e.rows.length === 0) continue;
      for (const phrase of lineLists(text)) {
        expect(repeatsLines(phrase, e.rows), `${e.kind} repeats its own lines: ${text}`).toBe(false);
      }
    }
  }
}
