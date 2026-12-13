// Small text helpers for the page. Locale-independent, so the page reads the same on every machine.

/** "2,577". */
export const count = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "1 day", "11 days". */
export const days = (n: number) => (n === 1 ? '1 day' : `${count(n)} days`);

/** "1 Application", "25 Applications". */
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** "DW" for "Dana Wu"; "?" for a blank name. */
export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => [...part][0]);
  const picked = letters.length > 1 ? [letters[0], letters[letters.length - 1]] : letters;
  return picked.join('').toUpperCase() || '?';
}

/** Runs of consecutive line numbers: [4,5,6,7,8,9,22] → ["4–9", "22"]. Sorted and without repeats first. */
export function lineRuns(lines: number[]): string[] {
  const sorted = [...new Set(lines)].sort((a, b) => a - b);
  const runs: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    runs.push(i === j ? `${sorted[i]}` : `${sorted[i]}–${sorted[j]}`);
    i = j;
  }
  return runs;
}

/**
 * "line 7", "lines 4–9, 22". With `maxRuns`, a long list ends in "…" ("lines 4–9, 22, …"); without it,
 * every line is named.
 */
export function lineRanges(lines: number[], maxRuns?: number): string {
  const runs = lineRuns(lines);
  const label = runs.length === 1 && !runs[0].includes('–') ? 'line' : 'lines';
  const shown = maxRuns !== undefined && runs.length > maxRuns ? [...runs.slice(0, maxRuns), '…'] : runs;
  return `${label} ${shown.join(', ')}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-24" → "24 Nov 2026", as the email writes a Status Date. */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
