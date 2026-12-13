// End-to-end at scale: 12,000 generated lines with mixed date formats and about 2% messiness.
import { describe, expect, it } from 'vitest';
import { generateLarge, LARGE_DATA_LINES } from '../../../scripts/generate-large';
import { AS_OF, counts, expectAccounting, expectPlainEnglish, kindsOf, run } from './helpers';

// large.csv is not committed (a 1 MB file swamps every diff); the rows are generated in memory.
// `npm run generate:large` writes the same text to src/core/fixtures/large.csv for anyone who wants to open it.
const text = generateLarge();

describe('large.csv', () => {
  it('is deterministic, with 12,000 data lines', () => {
    expect(generateLarge()).toBe(text);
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

const LARGE_COUNTS = { applications: 11907, counts: { stuck: 9405, undated: 40, conflicting: 37, unassigned: 1364 } };
