/** Test-only: checks on the Data Check text the Office Manager reads. */
import { expect } from 'vitest';
import type { DataCheckEntry } from '../core/index';

/** Every "line 5" / "lines 5 and 47" / "lines 2, 3 and 4" phrase in a text, as its line numbers. */
export function lineLists(text: string): number[][] {
  return [...text.matchAll(/\blines? (\d+(?:(?:, | and )\d+)*)/g)].map((m) => m[1].split(/, | and /).map(Number));
}

const sameSet = (a: number[], b: number[]) => {
  const sa = new Set(a);
  const sb = new Set(b);
  return sa.size === sb.size && [...sa].every((n) => sb.has(n));
};

/**
 * The UI shows an entry's `rows` once, so no message or action may just repeat them; line numbers that
 * say something more (which line says what, which line was kept) are fine. And the Export has Lines, not rows.
 */
export function expectLineWording(entries: DataCheckEntry[]) {
  for (const e of entries) {
    for (const text of [e.message, e.action]) {
      expect(text, `${e.kind}: ${text}`).not.toMatch(/\brows?\b/i);
      if (e.rows.length === 0) continue;
      for (const lines of lineLists(text)) {
        expect(sameSet(lines, e.rows), `${e.kind} repeats its own lines: ${text}`).toBe(false);
      }
    }
  }
}
