// Shared by the end-to-end tests: read a fixture, run it through the public API, check the invariants.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect } from 'vitest';
import { defaultProfile, evaluate, parseExport } from '../index';
import type { DataCheckKind, IsoDate, ParseResult, Report, StuckItem } from '../index';
import { expectLineWording } from '../../test/dataCheckText';

export const AS_OF: IsoDate = '2026-11-30';

export const readFixture = (name: string) => readFileSync(resolve(__dirname, '../fixtures', name), 'utf8');

export function run(csvText: string, asOfDate: IsoDate = AS_OF): { parsed: ParseResult; report: Report } {
  const parsed = parseExport(csvText, defaultProfile);
  const report = evaluate(parsed, defaultProfile, { asOfDate });
  return { parsed, report };
}

/**
 * The Spec's accounting invariant: every data line is in exactly one of an Application's sourceRows,
 * a blank-row entry or the missing-required-column entry, and the outcomes add up to the Applications.
 */
export function expectAccounting({ parsed, report }: { parsed: ParseResult; report: Report }, dataLines: number[]) {
  const seen = new Map<number, number>();
  const add = (line: number) => seen.set(line, (seen.get(line) ?? 0) + 1);
  for (const app of parsed.applications) app.sourceRows.forEach(add);
  for (const e of report.dataCheck) if (e.kind === 'blank-row' || e.kind === 'missing-required-column') e.rows.forEach(add);
  expect([...seen.keys()].sort((a, b) => a - b)).toEqual(dataLines);
  for (const [line, count] of seen) expect(count, `line ${line} accounted for once`).toBe(1);
  expect(report.dataRowCount).toBe(dataLines.length);
  expect(Object.values(report.outcomes).reduce((a, b) => a + b, 0)).toBe(parsed.applications.length);
}

export const kindsOf = (report: Report): DataCheckKind[] => [...new Set(report.dataCheck.map((e) => e.kind))].sort();

export const counts = (report: Report) => ({
  stuck: report.outcomes.stuck,
  undated: report.outcomes.undated,
  conflicting: report.outcomes.conflicting,
  unassigned: report.unassigned.items.length + report.unassigned.undated.length + report.unassigned.conflicting.length,
});

/** Data Check text the Office Manager can read: no jargon, no empty quotes, dates written as "30 Nov 2026". */
export function expectPlainEnglish(report: Report) {
  for (const e of report.dataCheck) {
    for (const text of [e.message, e.action]) {
      expect(text.trim(), `${e.kind} text`).not.toBe('');
      expect(text, `${e.kind}: ${text}`).not.toMatch(/\b(null|undefined|NaN|parse[ds]?|parsing|index|regex|csv)\b|\[object|""/i);
      expect(text, `${e.kind}: ${text}`).not.toMatch(/\b\d{4}-\d{2}-\d{2}\b/);
    }
  }
  expectLineWording(report.dataCheck);
}

/** [candidateName, jobTitle, daysStuck] for each item, in order. */
export const summary = (items: StuckItem[]) => items.map((i) => [i.application.candidateName, i.application.jobTitle, i.daysStuck]);
