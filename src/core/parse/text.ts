// Small text helpers shared by the parse step: normalizing values and writing plain-English lists.

/** Trims and collapses runs of whitespace to one space. */
export function tidy(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Tidied and lower-cased, for comparing names, job titles and statuses. */
export function fold(value: string): string {
  return tidy(value).toLowerCase();
}

/** Lower-cased letters and digits only, for matching column names. */
export function headerKey(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "a", "a and b", "a, b and c"; long lists end with "and N more". */
export function joinList(items: string[], max = 10, conjunction = 'and'): string {
  if (items.length > max) {
    const shown = items.slice(0, max);
    return `${shown.join(', ')} and ${items.length - max} more`;
  }
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${conjunction} ${items[items.length - 1]}`;
}

/** "line 5", "lines 5 and 47", "lines 2, 3 and 4". */
export function lineList(lines: number[], max = 20): string {
  return `${lines.length === 1 ? 'line' : 'lines'} ${joinList(lines.map(String), max)}`;
}

/** True when two lists name the same line numbers (order and repeats don't matter). */
export function sameLines(a: number[], b: number[]): boolean {
  const set = new Set(b);
  return new Set(a).size === set.size && a.every((n) => set.has(n));
}

export function quoted(value: string): string {
  return `"${value}"`;
}
