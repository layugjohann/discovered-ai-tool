// End-to-end: each messy fixture goes through parseExport then evaluate, via src/core/index.ts only.
// Expected results are listed in src/core/fixtures/README.md.
import { describe, expect, it } from 'vitest';
import type { DataCheckKind } from '../index';
import { AS_OF, counts, expectAccounting, expectPlainEnglish, kindsOf, readFixture, run, summary } from './helpers';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

interface Expected {
  file: string;
  dataLines: number[];
  applications: number;
  stuck: number;
  undated: number;
  /** Conflicting Applications (Issue 10); 0 when left out. */
  conflicting?: number;
  unassigned: number;
  kinds: DataCheckKind[];
}

const FIXTURES: Expected[] = [
  { file: 'normal.csv', dataLines: range(2, 15), applications: 14, stuck: 6, undated: 0, unassigned: 0, kinds: [] },
  {
    file: 'missing-fields.csv', dataLines: range(2, 7), applications: 6, stuck: 2, undated: 2, unassigned: 2,
    kinds: ['missing-email', 'missing-hiring-manager', 'missing-status', 'missing-status-date'],
  },
  { file: 'mixed-dates.csv', dataLines: range(2, 9), applications: 8, stuck: 4, undated: 1, unassigned: 0, kinds: ['date-order-assumed', 'unreadable-date'] },
  { file: 'dmy-dates.csv', dataLines: range(2, 6), applications: 5, stuck: 3, undated: 0, unassigned: 0, kinds: [] },
  {
    file: 'duplicates.csv', dataLines: range(2, 9), applications: 5, stuck: 3, undated: 0, conflicting: 1, unassigned: 1,
    kinds: ['conflicting-rows', 'duplicate-row', 'missing-hiring-manager', 'multiple-jobs'],
  },
  { file: 'reordered-extra-columns.csv', dataLines: range(2, 4), applications: 3, stuck: 2, undated: 0, unassigned: 0, kinds: ['unknown-column'] },
  { file: 'missing-required-column.csv', dataLines: range(2, 4), applications: 0, stuck: 0, undated: 0, unassigned: 0, kinds: ['missing-required-column'] },
  { file: 'empty.csv', dataLines: [], applications: 0, stuck: 0, undated: 0, unassigned: 0, kinds: ['empty-file'] },
  { file: 'header-only.csv', dataLines: [], applications: 0, stuck: 0, undated: 0, unassigned: 0, kinds: ['empty-file'] },
  { file: 'blank-lines.csv', dataLines: range(2, 8), applications: 3, stuck: 1, undated: 0, unassigned: 0, kinds: ['blank-row'] },
  // Line 3's record runs onto line 4 (a line break inside a quoted job title), so the next record starts on line 5.
  { file: 'quoted.csv', dataLines: [2, 3, 5], applications: 3, stuck: 2, undated: 0, unassigned: 0, kinds: [] },
  { file: 'unknown-status.csv', dataLines: range(2, 6), applications: 5, stuck: 1, undated: 0, unassigned: 0, kinds: ['unknown-status'] },
];

describe.each(FIXTURES)(`$file (As-of Date ${AS_OF})`, (expected) => {
  const text = readFixture(expected.file);

  it('runs without throwing and accounts for every data line', () => {
    expect(() => run(text)).not.toThrow();
    expectAccounting(run(text), expected.dataLines);
  });

  it('has the expected counts and Data Check kinds', () => {
    const { parsed, report } = run(text);
    expect(parsed.applications).toHaveLength(expected.applications);
    expect(counts(report)).toEqual({
      stuck: expected.stuck,
      undated: expected.undated,
      conflicting: expected.conflicting ?? 0,
      unassigned: expected.unassigned,
    });
    expect(kindsOf(report)).toEqual([...expected.kinds].sort());
  });

  it('writes the Data Check in plain English', () => {
    expectPlainEnglish(run(text).report);
  });
});

const list = (file: string, manager: string) => run(readFixture(file)).report.stuckLists.find((l) => l.hiringManager === manager)!;

describe('fixture details', () => {
  it('normal.csv: each open Status is Stuck one day past its Threshold and not on it', () => {
    const { report } = run(readFixture('normal.csv'));
    expect(report.outcomes).toEqual({ stuck: 6, undated: 0, 'on-track': 6, closed: 2, 'unknown-status': 0, conflicting: 0 });
    expect(report.stuckLists.map((l) => l.hiringManager)).toEqual(['Dana Wu', 'Mike Torres']);
    expect(summary(list('normal.csv', 'Dana Wu').items)).toEqual([
      ['Kim Rowe', 'Office Assistant', 29],
      ['Cal Reed', 'Office Assistant', 10],
      ['Gus Lane', 'Office Assistant', 5],
    ]);
    expect(summary(list('normal.csv', 'Mike Torres').items)).toEqual([
      ['Ivy Nash', 'Plumber', 15],
      ['Ada Stone', 'Plumber', 8],
      ['Eve Hart', 'Plumber', 4],
    ]);
    expect(report.dataCheck).toEqual([]);
  });

  it('missing-fields.csv: a blank Status gets a missing-status entry; its outcome stays unknown-status', () => {
    const { report } = run(readFixture('missing-fields.csv'));
    expect(report.outcomes['unknown-status']).toBe(1);
    expect(report.dataCheck.filter((e) => e.kind === 'unknown-status')).toEqual([]);
    const [missing] = report.dataCheck.filter((e) => e.kind === 'missing-status');
    expect(missing.rows).toEqual([5]);
    expect(missing.message).toBe('1 Application has no Status.');
    expect(missing.action).toMatch(/not put on any Stuck List/);
    expect(summary(report.unassigned.items)).toEqual([['Amy Diaz', 'Electrician', 20]]);
    expect(summary(report.unassigned.undated)).toEqual([['Ed Fox', 'Electrician', null]]);
    expect(summary(list('missing-fields.csv', 'Mike Torres').items)).toEqual([['Cy Ortiz', 'Plumber', 10]]);
    expect(summary(list('missing-fields.csv', 'Mike Torres').undated)).toEqual([['Bo Chen', 'Plumber', null]]);
  });

  it('mixed-dates.csv: reads every supported format and leaves the unreadable one undated', () => {
    const { parsed, report } = run(readFixture('mixed-dates.csv'));
    expect(parsed.applications.map((a) => a.statusDate)).toEqual([
      '2026-11-01', '2026-11-05', '2026-11-28', '2026-11-25', '2026-11-03', null, '2026-11-29', '2026-11-20',
    ]);
    expect(report.dataCheck.find((e) => e.kind === 'unreadable-date')!.message).toContain('"next Tuesday"');
    // 11/3/2026 is the only date that could be read either way; it is read month first (the profile's order).
    expect(report.dataCheck.find((e) => e.kind === 'date-order-assumed')!.rows).toEqual([6]);
  });

  it('dmy-dates.csv: 25/11/2026 makes every slash date day first', () => {
    const { parsed } = run(readFixture('dmy-dates.csv'));
    expect(parsed.applications.map((a) => a.statusDate)).toEqual(['2026-11-25', '2026-11-12', '2026-11-28', '2026-11-01', '2026-11-30']);
    // Read month first, 12/11/2026 would be 11 Dec: after the As-of Date and not Stuck.
    expect(summary(list('dmy-dates.csv', 'Mike Torres').items)).toEqual([
      ['Ben Lim', 'Plumber', 18],
      ['Ana Cruz', 'Plumber', 5],
    ]);
  });

  it('duplicates.csv: merges copies, makes Bram Cole a Conflicting Application, keeps three jobs apart', () => {
    const { parsed, report } = run(readFixture('duplicates.csv'));
    const ava = parsed.applications.find((a) => a.email === 'ava.bloom@example.com')!;
    expect(ava.sourceRows).toEqual([2, 3, 4]);
    expect(ava.candidateName).toBe('Ava Bloom');
    expect(ava.conflictingLines).toBeNull();
    // Worked by hand: line 5 says Offer Sent on 25 Nov, line 6 Interview Scheduled on 15 Nov. They disagree, so
    // neither is chosen; both name Dana Wu. Oldest Status Date first: line 6, then line 5.
    const bram = parsed.applications.find((a) => a.candidateName === 'Bram Cole')!;
    expect(bram.sourceRows).toEqual([5, 6]);
    expect(bram.conflictingLines!.map((l) => [l.status, l.statusDate, l.lines, l.hiringManager])).toEqual([
      ['Interview Scheduled', '2026-11-15', [6], 'Dana Wu'],
      ['Offer Sent', '2026-11-25', [5], 'Dana Wu'],
    ]);
    const dana = list('duplicates.csv', 'Dana Wu');
    expect(dana.conflicting.map((i) => [i.application.candidateName, i.nextAction])).toEqual([
      ['Bram Cole', 'Check the current Status in Discovered. If an offer is out, follow up on it.'],
    ]);
    expect(report.dataCheck.find((e) => e.kind === 'conflicting-rows')!.action).toBe(
      "We didn't choose between them. It's on Dana Wu's list to check.",
    );
    expect(parsed.applications.filter((a) => a.candidateName === 'Cleo Dunn')).toHaveLength(3);
    expect(report.dataCheck.find((e) => e.kind === 'multiple-jobs')!.rows).toEqual([7, 8, 9]);
    expect(summary(report.unassigned.items)).toEqual([['Cleo Dunn', 'Electrician', 29]]);
  });

  it('reordered-extra-columns.csv: matches shuffled, re-cased headings and keeps Source and Phone', () => {
    const { parsed, report } = run(readFixture('reordered-extra-columns.csv'));
    expect(parsed.unknownColumns).toEqual(['phone', 'Source']);
    expect(parsed.applications[0]).toMatchObject({
      candidateName: 'Ada Moss', email: 'ada.moss@example.com', jobTitle: 'Office Assistant', hiringManager: 'Dana Wu',
      status: 'Interview Requested', statusDate: '2026-11-20', assessmentScore: 70, extra: { phone: '555-0101', Source: 'Indeed' },
    });
    expect(summary(list('reordered-extra-columns.csv', 'Mike Torres').items)).toEqual([['Cara Holt', 'Plumber', 28]]);
    expect(report.dataCheck[0].rows).toEqual([]);
  });

  it('missing-required-column.csv: names the missing Status column and lists every line', () => {
    const { report } = run(readFixture('missing-required-column.csv'));
    expect(report.dataCheck).toHaveLength(1);
    expect(report.dataCheck[0].message).toContain('"Status"');
    expect(report.dataCheck[0].rows).toEqual([2, 3, 4]);
    expect(report.stuckLists).toEqual([]);
  });

  it('blank-lines.csv: lists the empty, comma-only and space-only lines', () => {
    const { report } = run(readFixture('blank-lines.csv'));
    expect(report.dataCheck.find((e) => e.kind === 'blank-row')!.rows).toEqual([3, 4, 6, 8]);
  });

  it('quoted.csv: keeps commas, quotes and line breaks inside quoted values, and drops the BOM', () => {
    const { parsed } = run(readFixture('quoted.csv'));
    expect(readFixture('quoted.csv').startsWith('﻿')).toBe(true);
    expect(readFixture('quoted.csv')).toContain('\r\n');
    expect(parsed.applications.map((a) => [a.candidateName, a.jobTitle, a.statusDate, a.sourceRows])).toEqual([
      ['Reyes, Tara', 'Plumber, Senior', '2026-11-01', [2]],
      ['Ng "Annie" Ann', 'Office Assistant', '2026-11-20', [3]],
      ['Bo Li', 'Plumber', '2026-11-30', [5]],
    ]);
  });

  it('unknown-status.csv: "Hired" and "On Hold" are counted, never Stuck, never dropped', () => {
    const { report } = run(readFixture('unknown-status.csv'));
    expect(report.outcomes).toMatchObject({ 'unknown-status': 3, stuck: 1 });
    const unknown = report.dataCheck.filter((e) => e.kind === 'unknown-status');
    expect(unknown.map((e) => e.rows)).toEqual([[2], [3, 4]]);
    expect(unknown[0].message).toContain('"Hired"');
    expect(unknown[1].message).toContain('"On Hold"');
  });
});
