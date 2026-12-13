import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultProfile, parseExport } from './index';
import type { CustomerProfile, DataCheckKind, ParseResult } from './types';
import { expectLineWording } from '../test/dataCheckText';

const sample = readFileSync(resolve(__dirname, '../../docs/samples/sample_export.csv'), 'utf8');

const HEADER = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const csv = (...lines: string[]) => lines.join('\n');
const parse = (text: string, profile: CustomerProfile = defaultProfile) => parseExport(text, profile);
const kinds = (r: ParseResult) => new Set(r.dataCheck.map((e) => e.kind));
const entries = (r: ParseResult, kind: DataCheckKind) => r.dataCheck.filter((e) => e.kind === kind);
const byName = (r: ParseResult, name: string, job?: string) =>
  r.applications.filter((a) => a.candidateName === name && (job === undefined || a.jobTitle === job));

/** Every data line is in exactly one of: an Application's sourceRows, a blank-row entry, the missing-required-column entry. */
function expectAccounting(r: ParseResult, dataLines: number[]) {
  const seen = new Map<number, number>();
  const add = (n: number) => seen.set(n, (seen.get(n) ?? 0) + 1);
  for (const a of r.applications) a.sourceRows.forEach(add);
  for (const e of entries(r, 'blank-row')) e.rows.forEach(add);
  for (const e of entries(r, 'missing-required-column')) e.rows.forEach(add);
  expect([...seen.keys()].sort((a, b) => a - b)).toEqual(dataLines);
  for (const [line, count] of seen) expect(count, `line ${line}`).toBe(1);
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

function expectPlainEnglish(r: ParseResult) {
  for (const e of r.dataCheck) {
    for (const text of [e.message, e.action]) {
      expect(text.trim(), `${e.kind} text`).not.toBe('');
      expect(text, `${e.kind}: ${text}`).not.toMatch(/\b(null|undefined|NaN|parse[ds]?|parsing|row index|index|regex|csv)\b|\[object/i);
    }
  }
  expectLineWording(r.dataCheck);
}

describe('parseExport on the sample Export', () => {
  const r = parse(sample);

  it('pins the number of Applications and the set of Data Check kinds', () => {
    expect(r.dataRowCount).toBe(47);
    expect(r.applications).toHaveLength(44);
    expect(kinds(r)).toEqual(new Set(['duplicate-row', 'conflicting-rows', 'multiple-jobs', 'missing-status-date']));
    expect(r.unknownColumns).toEqual([]);
    expect(r.newestStatusDate).toBe('2026-11-30');
  });

  it('accounts for every data line exactly once', () => {
    expectAccounting(r, range(2, 48));
  });

  it('merges the exact duplicate Hana Lee rows', () => {
    const [hana] = byName(r, 'Hana Lee');
    expect(byName(r, 'Hana Lee')).toHaveLength(1);
    expect(hana.sourceRows).toEqual([5, 47]);
    expect(hana.statusDate).toBe('2026-11-12');
    const dup = entries(r, 'duplicate-row');
    expect(dup).toHaveLength(1);
    expect(dup[0].rows).toEqual([5, 47]);
    expect(dup[0].message).toBe('2 lines were exact copies of each other.');
    expect(dup[0].action).toBe('We kept one.');
  });

  it('makes Tara Reyes a Conflicting Application without choosing a line', () => {
    const tara = byName(r, 'Tara Reyes');
    expect(tara).toHaveLength(1);
    expect(tara[0].sourceRows).toEqual([24, 25]);
    expect(tara[0].conflictingLines).toEqual([
      { lines: [25], status: 'Offer Sent', statusDate: '2026-11-24', rawDate: '24 Nov 2026', hiringManager: 'Mike Torres' },
      { lines: [24], status: 'New candidate', statusDate: '2026-11-30', rawDate: '30 Nov 2026', hiringManager: 'Mike Torres' },
    ]);
    // The newest line's values, for display only.
    expect(tara[0]).toMatchObject({ status: 'New candidate', statusDate: '2026-11-30', hiringManager: 'Mike Torres' });
    const entry = entries(r, 'conflicting-rows').find((e) => e.message.includes('Tara Reyes'))!;
    expect(entry.rows).toEqual([24, 25]);
    expect(entry.message).toBe(
      'Tara Reyes (HVAC Technician) appears on 2 lines with different details: line 24 says "New candidate" on 30 Nov 2026 and line 25 says "Offer Sent" on 24 Nov 2026.',
    );
    expect(entry.action).toBe("We didn't choose between them. It's on Mike Torres's list to check.");
  });

  it('makes Rosa Lopez (Plumber) a Conflicting Application and leaves her HVAC Application alone', () => {
    const plumber = byName(r, 'Rosa Lopez', 'Plumber');
    expect(plumber).toHaveLength(1);
    expect(plumber[0].sourceRows).toEqual([6, 48]);
    expect(plumber[0].conflictingLines!.map((l) => [l.status, l.statusDate, l.lines])).toEqual([
      ['Interview Scheduled', '2026-11-17', [6]],
      ['New candidate', '2026-11-28', [48]],
    ]);
    const hvac = byName(r, 'Rosa Lopez', 'HVAC Technician')[0];
    expect(hvac.sourceRows).toEqual([7]);
    expect(hvac.conflictingLines).toBeNull();
    const entry = entries(r, 'conflicting-rows').find((e) => e.message.includes('Rosa Lopez'))!;
    expect(entry.rows).toEqual([6, 48]);
    expect(entry.message).toContain('Plumber');
    expect(entry.message).toContain('"Interview Scheduled"');
    expect(entry.message).toContain('"New candidate"');
    // Line 6 has an Assessment Score and line 48 doesn't, but that is not an extra column.
    expect(entry.action).toBe("We didn't choose between them. It's on Mike Torres's list to check.");
    expect(entries(r, 'conflicting-rows')).toHaveLength(2);
  });

  it("does not make Hana Lee's exact copies a Conflicting Application", () => {
    expect(byName(r, 'Hana Lee')[0].conflictingLines).toBeNull();
    expect(r.applications.filter((a) => a.conflictingLines !== null).map((a) => a.candidateName)).toEqual(['Rosa Lopez', 'Tara Reyes']);
  });

  it('reads slash dates month first because 11/30/2026 proves it', () => {
    expect(byName(r, 'Nia Brown')[0].statusDate).toBe('2026-11-12');
    expect(byName(r, 'Pia Lee', 'Electrician')[0].statusDate).toBe('2026-11-30');
    expect(byName(r, 'Kai Brown')[0].statusDate).toBe('2026-11-11');
    expect(kinds(r).has('date-order-assumed')).toBe(false);
  });

  it('reads "D Mon YYYY" dates', () => {
    expect(byName(r, 'Rosa Smith')[0].statusDate).toBe('2026-11-29');
  });

  it('reports blank Status Dates', () => {
    expect(byName(r, 'Lena Lee', 'HVAC Technician')[0].statusDate).toBeNull();
    const [entry] = entries(r, 'missing-status-date');
    expect(entry.rows).toEqual([3, 4, 20, 45, 46]);
  });

  it('keeps one Candidate on several jobs as separate Applications, reported once', () => {
    expect(byName(r, 'Lena Lee')).toHaveLength(3);
    const multi = entries(r, 'multiple-jobs');
    expect(multi).toHaveLength(1);
    for (const name of ['Lena Lee', 'Rosa Lopez', 'Pia Lee', 'Eli Kim', 'Ivan Santos']) {
      expect(multi[0].message).toContain(name);
    }
  });

  it('fills in every Application field', () => {
    const [rosa] = byName(r, 'Rosa Smith');
    expect(rosa).toEqual({
      id: 'rosa.smith@example.com|electrician',
      candidateKey: 'rosa.smith@example.com',
      candidateName: 'Rosa Smith',
      email: 'rosa.smith@example.com',
      jobTitle: 'Electrician',
      hiringManager: null,
      status: 'Offer Sent',
      statusDate: '2026-11-29',
      assessmentScore: 91,
      sourceRows: [8],
      extra: {},
      conflictingLines: null,
    });
    expect(byName(r, 'Kai Lopez')[0].assessmentScore).toBeNull();
  });

  it('writes every Data Check entry in plain English', () => {
    expectPlainEnglish(r);
  });
});

describe('columns', () => {
  it('matches aliases in any order, ignoring case, spacing and punctuation', () => {
    const r = parse(csv('STATUS,  e-mail ,job_title,full name,Last-Updated', 'Offer Sent,a@x.com,Plumber,Ann Ng,2026-11-01'));
    expect(r.applications[0]).toMatchObject({
      candidateName: 'Ann Ng', email: 'a@x.com', jobTitle: 'Plumber', status: 'Offer Sent', statusDate: '2026-11-01',
      hiringManager: null, assessmentScore: null, extra: {},
    });
    expect(kinds(r).has('unknown-column')).toBe(false);
  });

  it('keeps unknown columns in extra and reports them once', () => {
    const r = parse(csv('Notes,Candidate Name,Job Title,Status,Source', 'call back,Ann Ng,Plumber,Offer Sent,Indeed', ',Bo Li,Plumber,Rejected,'));
    expect(r.unknownColumns).toEqual(['Notes', 'Source']);
    expect(r.applications[0].extra).toEqual({ Notes: 'call back', Source: 'Indeed' });
    expect(r.applications[1].extra).toEqual({ Notes: '', Source: '' });
    const unknown = entries(r, 'unknown-column');
    expect(unknown).toHaveLength(1);
    expect(unknown[0].message).toContain('"Notes"');
    expect(unknown[0].message).toContain('"Source"');
    expect(unknown[0].rows).toEqual([]);
    expectPlainEnglish(r);
  });

  it('rejects a file missing a required column with no Applications, listing every data line', () => {
    const r = parse(csv('Candidate Name,Email,Status', 'Ann Ng,a@x.com,Offer Sent', 'Bo Li,"b@x.com",', '"Cy\nDo",c@x.com,Rejected'));
    expect(r.applications).toEqual([]);
    const missing = entries(r, 'missing-required-column');
    expect(missing).toHaveLength(1);
    expect(missing[0].message).toContain('Job Title');
    expect(missing[0].rows).toEqual([2, 3, 4]);
    expect(r.dataCheck).toHaveLength(1);
    expect(r.dataRowCount).toBe(3);
    expectAccounting(r, [2, 3, 4]);
    expectPlainEnglish(r);
  });

  it('accounts for blank lines separately when a required column is missing', () => {
    const r = parse(csv('Candidate Name,Email,Status', 'Ann Ng,a@x.com,Offer Sent', '', 'Bo Li,b@x.com,Rejected'));
    expect(kinds(r)).toEqual(new Set(['missing-required-column', 'blank-row']));
    expect(entries(r, 'missing-required-column')[0].rows).toEqual([2, 4]);
    expect(entries(r, 'blank-row')[0].rows).toEqual([3]);
    expectAccounting(r, [2, 3, 4]);
    expectPlainEnglish(r);
  });

  it('uses the column whose alias comes first in the profile when several match one field', () => {
    const r = parse(csv('Date,Candidate Name,Job Title,Status,Status Date', '2026-01-01,Ann Ng,Plumber,Offer Sent,2026-11-05'));
    expect(r.applications[0].statusDate).toBe('2026-11-05');
    expect(r.applications[0].extra).toEqual({ Date: '2026-01-01' });
    expect(r.unknownColumns).toEqual(['Date']);
    const entry = r.dataCheck.find((e) => e.message.includes('"Date"'));
    expect(entry).toBeDefined();
    expect(entry!.message).toContain('"Status Date"');
    expectPlainEnglish(r);
  });

  it('reports unknown and set-aside columns in one unknown-column entry', () => {
    const r = parse(csv('Date,Candidate Name,Job Title,Status,Status Date,Notes', '2026-01-01,Ann Ng,Plumber,Offer Sent,2026-11-05,hi'));
    const unknown = entries(r, 'unknown-column');
    expect(unknown).toHaveLength(1);
    expect(unknown[0].message).toContain('"Notes"');
    expect(unknown[0].message).toContain('"Date"');
    expect(r.unknownColumns).toEqual(['Date', 'Notes']);
    expectPlainEnglish(r);
  });

  it('gives repeated unknown column names their own extra keys', () => {
    const r = parse(csv('Candidate Name,Job Title,Status,Notes,Notes', 'Ann Ng,Plumber,Offer Sent,one,two'));
    expect(r.applications[0].extra).toEqual({ Notes: 'one', 'Notes (2)': 'two' });
  });
});

describe('empty files', () => {
  it.each([
    ['nothing at all', ''],
    ['whitespace only', '  \n \r\n\t '],
    ['header only', HEADER],
    ['header only with a line ending', HEADER + '\r\n'],
  ])('%s gives empty-file and never throws', (_label, text) => {
    const r = parse(text);
    expect(r.applications).toEqual([]);
    expect([...kinds(r)]).toEqual(['empty-file']);
    expect(r.newestStatusDate).toBeNull();
    expectPlainEnglish(r);
  });

  it('header plus blank lines is empty but still accounts for the blank lines', () => {
    const r = parse(csv(HEADER, '', ',,,,,,'));
    expect(kinds(r)).toEqual(new Set(['empty-file', 'blank-row']));
    expect(r.dataRowCount).toBe(2);
    expectAccounting(r, [2, 3]);
  });
});

describe('file format', () => {
  it('handles a BOM, CRLF line endings and quoted fields with commas and newlines', () => {
    const text =
      '﻿' +
      [
        'Candidate Name,Job Title,Status,Status Date,Notes',
        '"Ng, Ann",Plumber,Offer Sent,2026-11-01,"line one\r\nline two\r\nline three"',
        'Bo Li,"Electrician, Senior",Rejected,2026-11-02,"says ""hi"""',
        'Cy Do,Plumber,Offer Sent,2026-11-03,',
      ].join('\r\n') +
      '\r\n';
    const r = parse(text);
    expect(r.applications.map((a) => a.candidateName)).toEqual(['Ng, Ann', 'Bo Li', 'Cy Do']);
    expect(r.applications.map((a) => a.sourceRows)).toEqual([[2], [5], [6]]);
    expect(r.applications[0].extra.Notes).toBe('line one\nline two\nline three');
    expect(r.applications[1].jobTitle).toBe('Electrician, Senior');
    expect(r.applications[1].extra.Notes).toBe('says "hi"');
    expect(r.dataRowCount).toBe(3);
    expect(r.unknownColumns).toEqual(['Notes']);
  });

  it('reads every line after an unclosed quote instead of swallowing the rest of the file', () => {
    const r = parse(
      csv(HEADER, '"Bo" Li,b@x.com,Plumber,Dana,Offer Sent,2026-11-01,', 'Cy Do,c@x.com,Plumber,Dana,Rejected,2026-11-02,', 'Di Wu,d@x.com,Plumber,Dana,Offer Sent,2026-11-03,'),
    );
    expect(r.applications.map((a) => a.candidateName)).toEqual(['"Bo" Li', 'Cy Do', 'Di Wu']);
    expect(r.dataRowCount).toBe(3);
    expectAccounting(r, [2, 3, 4]);
  });

  it('drops blank rows and reports their line numbers', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,', '', ' , , ,,,,', 'Bo Li,b@x.com,Plumber,Dana,Rejected,2026-11-02,', ''));
    expect(r.applications).toHaveLength(2);
    const [blank] = entries(r, 'blank-row');
    expect(blank.rows).toEqual([3, 4]);
    expect(blank.message).toBe('2 lines were empty.');
    expect(r.dataRowCount).toBe(4);
    expectAccounting(r, [2, 3, 4, 5]);
    expectPlainEnglish(r);
  });

  it('pads short rows and keeps surplus cells, naming their lines in the Data Check', () => {
    const r = parse(csv('Candidate Name,Job Title,Status', 'Ann Ng,Plumber', 'Bo Li,Plumber,Rejected,surprise', 'Cy Do,Plumber,Rejected,', 'Di Wu,Plumber,Rejected,x,y'));
    expect(r.applications[0].status).toBe('');
    expect(r.applications[1].extra).toEqual({ 'Column 4': 'surprise' });
    expect(r.applications[2].extra).toEqual({});
    expect(r.applications[3].extra).toEqual({ 'Column 4': 'x', 'Column 5': 'y' });
    const unknown = entries(r, 'unknown-column');
    expect(unknown).toHaveLength(1);
    expect(unknown[0].rows).toEqual([3, 5]);
    expect(unknown[0].message).toBe('2 lines have more values than the file has column names.');
    expectPlainEnglish(r);
  });

  it('keeps surplus cells under keys that cannot clash with a real or blank heading', () => {
    const r = parse(csv('Candidate Name,Job Title,Status,,Column 6,column 7', 'Ann Ng,Plumber,Rejected,a,b,c,d,e'));
    const extra = r.applications[0].extra;
    expect(extra['Column 4']).toBe('a');
    expect(extra['Column 6']).toBe('b');
    expect(extra['column 7']).toBe('c');
    expect(Object.keys(extra)).toHaveLength(5);
    expect(Object.entries(extra).filter(([key]) => !['Column 4', 'Column 6', 'column 7'].includes(key)).map(([, v]) => v).sort()).toEqual(['d', 'e']);
    expect(entries(r, 'unknown-column')).toHaveLength(1);
    expect(entries(r, 'unknown-column')[0].rows).toEqual([2]);
  });
});

describe('dates', () => {
  const dated = (...dates: string[]) =>
    parse(csv('Candidate Name,Email,Job Title,Status,Status Date', ...dates.map((d, i) => `P${i},p${i}@x.com,Plumber,Offer Sent,"${d}"`)));
  const isoDates = (r: ParseResult) => r.applications.map((a) => a.statusDate);

  it('reads ISO, "D Mon YYYY" and "D Month YYYY"', () => {
    const r = dated('2026-11-05', '5 Nov 2026', '05 november 2026', '5 Sept 2026', '1 May 2026', ' 2026-1-7 ');
    expect(isoDates(r)).toEqual(['2026-11-05', '2026-11-05', '2026-11-05', '2026-09-05', '2026-05-01', '2026-01-07']);
    expect(r.dataCheck).toEqual([]);
  });

  it('reads slash dates day first when any first part is over 12', () => {
    const r = dated('3/4/2026', '25/12/2026');
    expect(isoDates(r)).toEqual(['2026-04-03', '2026-12-25']);
    expect(kinds(r).has('date-order-assumed')).toBe(false);
  });

  it('reads slash dates month first when any second part is over 12', () => {
    const r = dated('3/4/2026', '12/25/2026');
    expect(isoDates(r)).toEqual(['2026-03-04', '2026-12-25']);
    expect(kinds(r).has('date-order-assumed')).toBe(false);
  });

  it('falls back to the profile order with date-order-assumed when nothing proves it', () => {
    const r = dated('3/4/2026', '1/2/2026', '2026-11-01');
    expect(isoDates(r)).toEqual(['2026-03-04', '2026-01-02', '2026-11-01']);
    const [entry] = entries(r, 'date-order-assumed');
    expect(entry.rows).toEqual([2, 3]);
    expect(entry.message).toContain('month');
    expectPlainEnglish(r);

    const dmy = parse(csv('Candidate Name,Job Title,Status,Status Date', 'A,Plumber,Offer Sent,3/4/2026'), {
      ...defaultProfile,
      dateOrder: 'DMY',
    });
    expect(dmy.applications[0].statusDate).toBe('2026-04-03');
    expect(entries(dmy, 'date-order-assumed')[0].message).toContain('day');
    expect(entries(dmy, 'date-order-assumed')[0].action).toContain('Customer Profile');
    expect(entries(dmy, 'date-order-assumed')[0].action).not.toMatch(/settings/i);
  });

  it('reads each date by whichever order works when the file mixes both, and notes it', () => {
    const r = dated('25/12/2026', '12/25/2026', '3/4/2026');
    expect(isoDates(r)).toEqual(['2026-12-25', '2026-12-25', '2026-03-04']);
    const [entry] = entries(r, 'date-order-assumed');
    expect(entry).toBeDefined();
    expectPlainEnglish(r);
  });

  it('does not let an impossible slash date decide the order', () => {
    const r = dated('25/12/2026', '3/4/2026', '13/13/2026');
    expect(isoDates(r)).toEqual(['2026-12-25', '2026-04-03', null]);
    expect(kinds(r).has('date-order-assumed')).toBe(false);
  });

  it('does not let unrelated slash dates in no-date rows decide anything', () => {
    const r = dated('', '3/4/2026');
    expect(isoDates(r)).toEqual([null, '2026-03-04']);
  });

  it('reports a blank date as missing-status-date', () => {
    const r = dated('  ');
    expect(r.applications[0].statusDate).toBeNull();
    expect([...kinds(r)]).toEqual(['missing-status-date']);
    expect(entries(r, 'missing-status-date')[0].rows).toEqual([2]);
    expectPlainEnglish(r);
  });

  it.each(['next week', '31/31/2026', '2026-02-30', '30 Feb 2026', '13/13/2026', '5 Smarch 2026', '11/5/26'])(
    'reports "%s" as unreadable-date',
    (raw) => {
      const r = dated(raw);
      expect(r.applications[0].statusDate).toBeNull();
      const [entry] = entries(r, 'unreadable-date');
      expect(entry.rows).toEqual([2]);
      expect(entry.message).toContain(raw);
      expect(kinds(r).has('missing-status-date')).toBe(false);
      expectPlainEnglish(r);
    },
  );

  it('accepts 29 Feb only in leap years', () => {
    expect(isoDates(dated('2028-02-29'))).toEqual(['2028-02-29']);
    expect(isoDates(dated('2026-02-29'))).toEqual([null]);
  });

  it('reports the newest Status Date', () => {
    expect(dated('2026-11-05', '', '30 Nov 2026', 'junk').newestStatusDate).toBe('2026-11-30');
  });
});

describe('duplicates and conflicts', () => {
  it('treats rows that differ only in spacing, case or date format as exact copies', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,80', ' ann  ng ,A@X.COM, plumber,dana,offer sent,1 Nov 2026,80.0'));
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0]).toMatchObject({ candidateName: 'Ann Ng', sourceRows: [2, 3] });
    expect([...kinds(r)]).toEqual(['duplicate-row']);
  });

  it('reports three copies once', () => {
    const row = 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,';
    const r = parse(csv(HEADER, row, row, row));
    const [dup] = entries(r, 'duplicate-row');
    expect(dup.message).toBe('3 lines were exact copies of each other.');
    expect(dup.action).toBe('We kept one.');
  });

  it('makes a Closed Status line next to an open one a Conflicting Application', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,', 'Ann Ng,a@x.com,Plumber,Dana,Rejected,2026-11-03,'));
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0].conflictingLines!.map((l) => l.status)).toEqual(['Offer Sent', 'Rejected']);
    expect(entries(r, 'conflicting-rows')[0].action).toBe("We didn't choose between them. It's on Dana's list to check.");
  });

  it('makes an undated line next to a dated one a Conflicting Application, undated last', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,,', 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,'));
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0]).toMatchObject({ status: 'Offer Sent', statusDate: '2026-11-01', sourceRows: [2, 3] });
    expect(r.applications[0].conflictingLines).toEqual([
      { lines: [3], status: 'Offer Sent', statusDate: '2026-11-01', rawDate: '2026-11-01', hiringManager: 'Dana' },
      { lines: [2], status: 'Offer Sent', statusDate: null, rawDate: '', hiringManager: 'Dana' },
    ]);
    // The conflicting-rows entry already says which line has no date.
    expect(kinds(r)).toEqual(new Set(['conflicting-rows']));
    expect(entries(r, 'conflicting-rows')[0].message).toContain('line 2 says "Offer Sent" with no Status Date');
  });

  it('keeps an unreadable date as written, and sorts it with the undated lines by line number', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Rejected,soon,', 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,,', 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-05,'));
    expect(r.applications[0].conflictingLines!.map((l) => [l.lines, l.statusDate, l.rawDate])).toEqual([
      [[4], '2026-11-05', '2026-11-05'],
      [[2], null, 'soon'],
      [[3], null, ''],
    ]);
    expect(kinds(r)).toEqual(new Set(['conflicting-rows']));
  });

  it('does not treat the same day written in different formats as a conflict', () => {
    const r = parse(
      csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,24 Nov 2026,', 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-24,', 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,11/24/2026,'),
    );
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0].conflictingLines).toBeNull();
    expect([...kinds(r)]).toEqual(['duplicate-row']);
  });

  it('keeps the later line when lines differ only in other columns (not a Conflicting Application)', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,70', 'Ann Ng,a@x.com,Plumber,Mike Torres,offer sent,1 Nov 2026,80'));
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0]).toMatchObject({ hiringManager: 'Mike Torres', assessmentScore: 80, conflictingLines: null });
    const [entry] = entries(r, 'conflicting-rows');
    expect(entry.rows).toEqual([2, 3]);
    expect(entry.action).toContain('We kept "offer sent" from line 3');
  });

  it('gives exact copies inside a Conflicting Application one entry', () => {
    const a = 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,';
    const r = parse(csv(HEADER, a, 'Ann Ng,a@x.com,Plumber,Dana,Rejected,2026-11-03,', a));
    expect(r.applications[0].sourceRows).toEqual([2, 3, 4]);
    expect(r.applications[0].conflictingLines!.map((l) => [l.status, l.lines])).toEqual([
      ['Offer Sent', [2, 4]],
      ['Rejected', [3]],
    ]);
    expect(entries(r, 'duplicate-row')[0].rows).toEqual([2, 4]);
    expect(entries(r, 'conflicting-rows')[0].rows).toEqual([2, 3, 4]);
    expectAccounting(r, [2, 3, 4]);
  });

  it('breaks a tie on Status Date by the first line number', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Dana,Rejected,2026-11-01,', 'Ann Ng,a@x.com,Plumber,Dana,Offer Sent,2026-11-01,'));
    expect(r.applications[0].conflictingLines!.map((l) => l.lines[0])).toEqual([2, 3]);
  });

  it('names every Hiring Manager on the lines, in line order, and the Unassigned List when there is none', () => {
    const two = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-01,', 'Ann Ng,a@x.com,Plumber,Dana Wu,Rejected,2026-11-03,', 'Ann Ng,a@x.com,Plumber,,Rejected,2026-11-04,'));
    expect(entries(two, 'conflicting-rows')[0].action).toBe("We didn't choose between them. It's on Mike Torres's and Dana Wu's lists to check.");
    const none = parse(csv(HEADER, 'Ann Ng,a@x.com,Plumber,,Offer Sent,2026-11-01,', 'Ann Ng,a@x.com,Plumber,,Rejected,2026-11-03,'));
    expect(entries(none, 'conflicting-rows')[0].action).toBe("We didn't choose between them. It's on the Unassigned List to check.");
  });

  it('matches the same job title regardless of case and spacing', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@x.com,HVAC  Technician,Dana,Offer Sent,2026-11-01,', 'Ann Ng,a@x.com,hvac technician,Dana,Rejected,2026-11-03,'));
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0].id).toBe('a@x.com|hvac technician');
  });
});

describe('missing email', () => {
  it('falls back to the name for candidateKey and says so', () => {
    const r = parse(csv(HEADER, 'Ann  Ng,,Plumber,Dana,Offer Sent,2026-11-01,', 'ann ng, ,Electrician,Dana,Offer Sent,2026-11-01,'));
    expect(r.applications.map((a) => a.candidateKey)).toEqual(['name:ann ng', 'name:ann ng']);
    expect(r.applications[0]).toMatchObject({ email: null, candidateName: 'Ann Ng', id: 'name:ann ng|plumber' });
    const [entry] = entries(r, 'missing-email');
    expect(entry.rows).toEqual([2, 3]);
    expect(entry.message).toContain('Ann Ng');
    expect(entries(r, 'multiple-jobs')).toHaveLength(1);
    expectPlainEnglish(r);
  });

  it('works when the file has no email column at all', () => {
    const r = parse(csv('Candidate Name,Job Title,Status', 'Ann Ng,Plumber,Offer Sent'));
    expect(r.applications[0].candidateKey).toBe('name:ann ng');
    expect(kinds(r).has('missing-email')).toBe(true);
  });
});

describe('scale', () => {
  it('parses 10,000 rows quickly', () => {
    const lines = [HEADER];
    for (let i = 0; i < 10_000; i++) {
      lines.push(`Person ${i},p${i}@x.com,Job ${i % 7},Manager ${i % 5},Offer Sent,${(i % 28) + 1}/11/2026,${i % 100}`);
    }
    const started = performance.now();
    const r = parse(lines.join('\n'));
    expect(performance.now() - started).toBeLessThan(2000);
    expect(r.applications).toHaveLength(10_000);
    expectAccounting(r, range(2, 10_001));
  });
});

describe('fixes from the review of PRs #2 and #3', () => {
  it('says once what it did when a file has an unknown column and rows with extra cells', () => {
    const r = parse(csv('Candidate Name,Job Title,Status,Source', 'Ann Ng,Plumber,Rejected,Indeed,surprise', 'Bo Li,Plumber,Rejected,Referral'));
    const [entry] = entries(r, 'unknown-column');
    expect(entry.message).toContain('"Source"');
    expect(entry.message).toContain('1 line has more values than the file has column names.');
    expect(entry.action.match(/\bkept\b/g)).toHaveLength(1);
    expectPlainEnglish(r);
  });

  it('says what was set aside once when a column clash comes with an unknown column', () => {
    const r = parse(csv('Candidate Name,Name,Job Title,Status,Source', 'Ann Ng,Ann,Plumber,Rejected,Indeed'));
    const [entry] = entries(r, 'unknown-column');
    expect(entry.message).toContain('"Name"');
    expect(entry.action).toContain('"Candidate Name"');
    expect(entry.action.match(/\bkept\b/g)).toHaveLength(1);
  });

  it('says which values from a losing conflicting row were not kept, and never claims they were', () => {
    const r = parse(
      csv(
        'Candidate Name,Email,Job Title,Status,Status Date,Source',
        'Ann Ng,ann@example.com,Plumber,New candidate,2026-11-01,Indeed,extra-cell',
        'Ann Ng,ann@example.com,Plumber,Offer Sent,2026-11-20,Referral',
      ),
    );
    expect(r.applications).toHaveLength(1);
    expect(r.applications[0].extra).toEqual({ Source: 'Referral' });
    const [conflict] = entries(r, 'conflicting-rows');
    expect(conflict.action).toBe(`We didn't choose between them. It's on the Unassigned List to check. The values in "Source" and "Column 7" on line 2 were not kept.`);
    expect(conflict.action).toContain('"Source"');
    expect(conflict.action).toContain('line 2');
    const [unknown] = entries(r, 'unknown-column');
    // The unknown-column entry must not claim line 2's values were kept.
    expect(unknown.action).toMatch(/except where another line for the same Application was kept instead/);
    expectPlainEnglish(r);
  });

  it('does not mention dropped values when the losing row has none that differ', () => {
    const r = parse(
      csv(
        'Candidate Name,Email,Job Title,Status,Status Date,Source',
        'Ann Ng,ann@example.com,Plumber,New candidate,2026-11-01,Indeed',
        'Ann Ng,ann@example.com,Plumber,Offer Sent,2026-11-20,indeed',
        'Bo Li,bo@example.com,Plumber,New candidate,2026-11-01,',
        'Bo Li,bo@example.com,Plumber,Offer Sent,2026-11-20,Referral',
      ),
    );
    for (const e of entries(r, 'conflicting-rows')) expect(e.action).not.toMatch(/not kept/);
    expect(entries(r, 'unknown-column')[0].action).not.toMatch(/except/);
  });

  it('uses glossary words in the missing-email action', () => {
    const r = parse(csv('Candidate Name,Job Title,Status', 'Ann Ng,Plumber,Offer Sent'));
    const [entry] = entries(r, 'missing-email');
    expect(entry.action).toContain('two different Candidates with the same name');
    expect(entry.action).not.toMatch(/\bpeople\b/);
  });

  it('mentions an Assessment Score it cannot read in the unknown-column entry', () => {
    const r = parse(csv(HEADER, 'Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,n/a', 'Bo Li,bo@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,85%', 'Cy Do,cy@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,'));
    expect(r.applications.map((a) => a.assessmentScore)).toEqual([null, 85, null]);
    const unknown = entries(r, 'unknown-column');
    expect(unknown).toHaveLength(1);
    expect(unknown[0].message).toContain('Assessment Score');
    expect(unknown[0].message).toContain('"n/a"');
    expect(unknown[0].rows).toEqual([2]);
    expect(unknown[0].action).toMatch(/blank/);
    expectPlainEnglish(r);
  });
});

describe('Data Check wording (Issue 08)', () => {
  it('says "line", never "row", and does not repeat the lines the entry already lists', () => {
    const r = parse(
      csv(
        HEADER,
        'Ann Ng,ann@example.com,Plumber,Dana,Offer Sent,2026-11-01,',
        '',
        'Ann Ng,ann@example.com,Plumber,Dana,Offer Sent,2026-11-01,',
        'Bo Li,,Plumber,Dana,Offer Sent,,',
        'Cy Do,cy@example.com,Plumber,Dana,Offer Sent,next week,',
        'Di Wu,di@example.com,Plumber,Dana,Offer Sent,11/3/2026,',
        'Ed Fox,ed@example.com,Plumber,Dana,Offer Sent,2026-11-01,n/a,surprise',
        'Flo Kay,flo@example.com,Plumber,Dana,New candidate,2026-11-01,',
        'Flo Kay,flo@example.com,Plumber,Dana,Offer Sent,2026-11-05,',
      ),
    );
    expect(kinds(r)).toEqual(
      new Set(['blank-row', 'duplicate-row', 'conflicting-rows', 'missing-email', 'missing-status-date', 'unreadable-date', 'date-order-assumed', 'unknown-column']),
    );
    expectPlainEnglish(r);
    expect(entries(r, 'missing-status-date')[0].message).toBe('1 Application has no Status Date: Bo Li (Plumber).');
    expect(entries(r, 'unreadable-date')[0].message).toBe('We couldn\'t read the Status Date "next week" for Cy Do (Plumber).');
    // Line numbers that say which line is which stay.
    expect(entries(r, 'conflicting-rows')[0].message).toContain('line 9 says "New candidate" on 1 Nov 2026');
  });

  it('names the line of each value when one entry covers several kinds of line', () => {
    const r = parse(csv(HEADER, 'Ann Ng,a@example.com,Plumber,Dana,Offer Sent,2026-11-01,n/a', 'Bo Li,b@example.com,Plumber,Dana,Offer Sent,2026-11-01,70,surprise'));
    const [unknown] = entries(r, 'unknown-column');
    expect(unknown.rows).toEqual([2, 3]);
    expect(unknown.message).toContain('1 line has more values than the file has column names (line 3).');
    expect(unknown.message).toContain('"n/a" (line 2)');
    expectPlainEnglish(r);
  });
});
