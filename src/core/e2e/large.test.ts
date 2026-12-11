// End-to-end at scale: 12,000 generated lines with mixed date formats and about 2% messiness.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateLarge, LARGE_DATA_LINES, LARGE_PATH } from '../../../scripts/generate-large';
import { AS_OF, counts, expectAccounting, expectPlainEnglish, kindsOf, run } from './helpers';

const generated = generateLarge();
// large.csv is committed because it is under 2 MB; if it is ever removed, the test generates it.
const text = existsSync(LARGE_PATH) ? readFileSync(LARGE_PATH, 'utf8') : generated;

describe('large.csv', () => {
  it('is the generator output, under 2 MB, with 12,000 data lines', () => {
    expect(text).toBe(generated);
    expect(generateLarge()).toBe(generated); // deterministic
    if (existsSync(LARGE_PATH)) expect(statSync(LARGE_PATH).size).toBeLessThan(2 * 1024 * 1024);
    expect(text.split('\n').length - 2).toBe(LARGE_DATA_LINES); // minus the header and the final newline
  });

  it('parses and evaluates in under 2 seconds', () => {
    const started = performance.now();
    const result = run(text);
    const ms = performance.now() - started;
    // stdout directly: Vitest's agent reporter hides console.log from passing tests.
    process.stdout.write(`\nlarge.csv: ${LARGE_DATA_LINES} lines parsed and evaluated in ${ms.toFixed(0)} ms\n`);
    expect(ms).toBeLessThan(2000);
    expect(result.report.dataRowCount).toBe(LARGE_DATA_LINES);
  });

  const result = run(text);

  it(`accounts for every data line (As-of Date ${AS_OF})`, () => {
    expectAccounting(result, Array.from({ length: LARGE_DATA_LINES }, (_, i) => i + 2));
  });

  it('reports every kind of mess the generator adds, and nothing else', () => {
    expect(kindsOf(result.report)).toEqual([
      'blank-row', 'conflicting-rows', 'duplicate-row', 'missing-email', 'missing-hiring-manager',
      'missing-status-date', 'unknown-status', 'unreadable-date',
    ]);
    const blankLines = text.split('\n').slice(1, -1).flatMap((line, i) => (line === '' ? [i + 2] : []));
    expect(result.report.dataCheck.find((e) => e.kind === 'blank-row')!.rows).toEqual(blankLines);
    expectPlainEnglish(result.report);
  });

  it('pins the counts (regression check; the generator is deterministic)', () => {
    expect(result.parsed.applications).toHaveLength(LARGE_COUNTS.applications);
    expect(counts(result.report)).toEqual(LARGE_COUNTS.counts);
    expect(result.report.stuckLists.map((l) => l.hiringManager)).toEqual(['Dana Wu', 'Lucy Ortega', 'Mike Torres', 'Raj Mehta']);
  });
});

const LARGE_COUNTS = { applications: 11907, counts: { stuck: 9432, undated: 40, unassigned: 1364 } };
