import { afterEach, describe, expect, it } from 'vitest';
import { defaultProfile, evaluate, parseExport } from './index';
import type { DataCheckEntry, Report } from './index';
import { app, parsed, sumOutcomes } from '../test/fakeParseResult';
import { expectLineWording } from '../test/dataCheckText';

const AS_OF = '2026-11-30';

let lastReport: Report | null = null;
let lastCount = 0;
function run(apps: ReturnType<typeof app>[], opts: Partial<Parameters<typeof evaluate>[2]> = {}, parseOver = {}) {
  const p = parsed(apps, parseOver);
  lastReport = evaluate(p, defaultProfile, { asOfDate: AS_OF, ...opts });
  lastCount = p.applications.length;
  return lastReport;
}

// Accounting invariant, checked after every test that evaluated something.
afterEach(() => {
  if (lastReport) expect(sumOutcomes(lastReport)).toBe(lastCount);
  lastReport = null;
});

const isoMinus = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
};

const kinds = (entries: DataCheckEntry[]) => entries.map((e) => e.kind);

describe('evaluate: Thresholds', () => {
  const openStatuses = Object.entries(defaultProfile.statuses).filter(([, r]) => r.thresholdDays !== null);

  it.each(openStatuses)('%s: exactly at the Threshold is on-track, one day more is stuck', (status, rule) => {
    const threshold = rule.thresholdDays!;
    const atThreshold = app({ candidateName: 'At Threshold', status, statusDate: isoMinus(AS_OF, threshold) });
    const overThreshold = app({ candidateName: 'Over Threshold', status, statusDate: isoMinus(AS_OF, threshold + 1) });
    const report = run([atThreshold, overThreshold]);

    expect(report.outcomes['on-track']).toBe(1);
    expect(report.outcomes.stuck).toBe(1);
    const [item] = report.stuckLists[0].items;
    expect(item.application).toBe(overThreshold);
    expect(item).toMatchObject({
      outcome: 'stuck',
      daysStuck: threshold + 1,
      thresholdDays: threshold,
      reason: rule.reason,
      nextAction: rule.nextAction,
    });
  });

  it('a Closed Status is closed however old', () => {
    const report = run([app({ status: 'Rejected', statusDate: '2020-01-01' }), app({ status: 'Rejected', statusDate: null })]);
    expect(report.outcomes.closed).toBe(2);
    expect(report.stuckLists).toEqual([]);
  });

  it('an open Status with no date is undated', () => {
    const a = app({ status: 'Interview Requested', statusDate: null });
    const report = run([a]);
    expect(report.outcomes.undated).toBe(1);
    expect(report.stuckLists[0].undated[0]).toMatchObject({
      application: a,
      outcome: 'undated',
      daysStuck: null,
      thresholdDays: 3,
      nextAction: 'Call them to book an interview time',
    });
    expect(report.stuckLists[0].items).toEqual([]);
  });

  it('matches Status ignoring case and extra spaces', () => {
    const report = run([
      app({ candidateName: 'A', status: '  assessment   COMPLETED ', statusDate: '2026-11-20' }),
      app({ candidateName: 'B', status: 'rejected', statusDate: '2026-11-20' }),
    ]);
    expect(report.outcomes).toMatchObject({ stuck: 1, closed: 1, 'unknown-status': 0 });
    expect(report.stuckLists[0].items[0].nextAction).toBe('Call the candidate');
  });

  it('a Status not in the Customer Profile is unknown-status, never Stuck, with one Data Check entry per Status', () => {
    const report = run([
      app({ candidateName: 'A', status: 'Hired', statusDate: '2020-01-01', sourceRows: [3] }),
      app({ candidateName: 'B', status: 'hired ', statusDate: null, hiringManager: null, sourceRows: [5] }),
      app({ candidateName: 'C', status: 'On Hold', sourceRows: [4] }),
    ]);
    expect(report.outcomes['unknown-status']).toBe(3);
    expect(report.stuckLists).toEqual([]);
    expect(report.unassigned).toEqual({ items: [], undated: [], conflicting: [] });
    const unknown = report.dataCheck.filter((e) => e.kind === 'unknown-status');
    expect(unknown).toHaveLength(2);
    expect(unknown[0].rows).toEqual([3, 5]);
    expect(unknown[0].message).toContain('"Hired"');
    expect(unknown[1].rows).toEqual([4]);
  });
});

describe('evaluate: missing Status', () => {
  it('a blank Status gets a missing-status entry, not unknown-status; its outcome stays unknown-status', () => {
    const report = run([
      app({ candidateName: 'A', status: '', sourceRows: [3] }),
      app({ candidateName: 'B', status: '  ', hiringManager: null, statusDate: null, sourceRows: [6] }),
      app({ candidateName: 'C', status: 'Hired', sourceRows: [4] }),
    ]);
    expect(report.outcomes['unknown-status']).toBe(3);
    expect(report.stuckLists).toEqual([]);
    expect(report.unassigned).toEqual({ items: [], undated: [], conflicting: [] });
    const missing = report.dataCheck.filter((e) => e.kind === 'missing-status');
    expect(missing).toEqual([
      { kind: 'missing-status', message: '2 Applications have no Status.', action: expect.stringContaining('Stuck List'), rows: [3, 6] },
    ]);
    const unknown = report.dataCheck.filter((e) => e.kind === 'unknown-status');
    expect(unknown.map((e) => [e.message, e.rows])).toEqual([['1 Application has the Status "Hired", which this tool doesn\'t know.', [4]]]);
  });
});

describe('evaluate: Days Stuck', () => {
  it.each([
    ['across a month end', '2026-10-28', '2026-11-02', 5],
    ['across a year end', '2026-12-30', '2027-01-02', 3],
    ['across a leap day', '2028-02-27', '2028-03-01', 3],
    ['across US DST end (1 Nov 2026)', '2026-10-31', '2026-11-02', 2],
    ['across EU DST end (25 Oct 2026)', '2026-10-24', '2026-10-26', 2],
    ['across US DST start (8 Mar 2026)', '2026-03-07', '2026-03-09', 2],
    ['across EU DST start (29 Mar 2026)', '2026-03-28', '2026-03-30', 2],
    ['over a long span', '2025-11-30', '2026-11-30', 365],
  ])('counts whole days %s', (_label, statusDate, asOfDate, expected) => {
    // A 0-day Threshold makes every Application with a past Status Date Stuck, so Days Stuck is visible.
    const zeroThreshold = { ...defaultProfile, statuses: { Waiting: { thresholdDays: 0, reason: 'r', nextAction: 'n' } } };
    const p = parsed([app({ status: 'Waiting', statusDate })]);
    const report = evaluate(p, zeroThreshold, { asOfDate });
    expect(report.stuckLists[0].items[0].daysStuck).toBe(expected);
    expect(sumOutcomes(report)).toBe(p.applications.length);
  });

  it('a Status Date after the As-of Date counts as 0 days and adds one future-date entry', () => {
    const report = run([
      app({ candidateName: 'A', status: 'Assessment Completed', statusDate: '2026-12-05', sourceRows: [7] }),
      app({ candidateName: 'B', status: 'Rejected', statusDate: '2026-12-01', sourceRows: [4] }),
      app({ candidateName: 'C', status: 'Assessment Completed', statusDate: AS_OF, sourceRows: [9] }),
    ]);
    expect(report.outcomes).toMatchObject({ 'on-track': 2, closed: 1 });
    const future = report.dataCheck.filter((e) => e.kind === 'future-date');
    expect(future).toHaveLength(1);
    expect(future[0].rows).toEqual([4, 7]);
    expect(future[0].message).toContain('(30 Nov 2026)');
    expect(future[0].message).not.toContain(AS_OF);
  });

  it('no future-date entry when nothing is after the As-of Date', () => {
    const report = run([app({ statusDate: AS_OF })]);
    expect(kinds(report.dataCheck)).not.toContain('future-date');
  });
});

describe('evaluate: Hiring Managers', () => {
  const stuck = { status: 'Assessment Completed', statusDate: '2026-11-20' } as const;

  it('groups Hiring Managers ignoring case and spacing, showing the first-seen spelling', () => {
    const report = run([
      app({ ...stuck, candidateName: 'A', hiringManager: 'Mike  Torres' }),
      app({ ...stuck, candidateName: 'B', hiringManager: 'mike torres' }),
      app({ ...stuck, candidateName: 'C', hiringManager: ' MIKE TORRES ' }),
    ]);
    expect(report.stuckLists).toHaveLength(1);
    expect(report.stuckLists[0].hiringManager).toBe('Mike  Torres');
    expect(report.stuckLists[0].items).toHaveLength(3);
  });

  it('no Hiring Manager → Unassigned List plus a missing-hiring-manager entry', () => {
    const report = run([
      app({ ...stuck, candidateName: 'A', jobTitle: 'Electrician', hiringManager: null, sourceRows: [6] }),
      app({ candidateName: 'B', jobTitle: 'Electrician', hiringManager: null, status: 'New candidate', statusDate: null, sourceRows: [2] }),
      app({ candidateName: 'C', jobTitle: 'Electrician', hiringManager: null, status: 'Rejected', sourceRows: [3] }),
    ]);
    expect(report.stuckLists).toEqual([]);
    expect(report.unassigned.items.map((i) => i.application.candidateName)).toEqual(['A']);
    expect(report.unassigned.undated.map((i) => i.application.candidateName)).toEqual(['B']);
    const missing = report.dataCheck.filter((e) => e.kind === 'missing-hiring-manager');
    expect(missing).toHaveLength(1);
    expect(missing[0].rows).toEqual([2, 3, 6]);
    expect(missing[0].message).toContain('Electrician');
  });

  it('jobManagerOverrides fill in a missing Hiring Manager only', () => {
    const report = run(
      [
        app({ ...stuck, candidateName: 'A', jobTitle: '  ELECTRICIAN ', hiringManager: null }),
        app({ ...stuck, candidateName: 'B', jobTitle: 'Electrician', hiringManager: 'Dana Wu' }),
        app({ ...stuck, candidateName: 'C', jobTitle: 'Roofer', hiringManager: null }),
      ],
      { jobManagerOverrides: { electrician: 'Sam Example' } },
    );
    expect(report.stuckLists.map((l) => [l.hiringManager, l.items.map((i) => i.application.candidateName)])).toEqual([
      ['Dana Wu', ['B']],
      ['Sam Example', ['A']],
    ]);
    expect(report.unassigned.items.map((i) => i.application.candidateName)).toEqual(['C']);
    const missing = report.dataCheck.filter((e) => e.kind === 'missing-hiring-manager');
    expect(missing).toHaveLength(1);
    expect(missing[0].message).toContain('Roofer');
  });

  it('sorts lists by Hiring Manager, items by Days Stuck then name, undated by name; omits managers with nothing to do', () => {
    const report = run([
      app({ candidateName: 'Zed', hiringManager: 'Mike Torres', status: 'Offer Sent', statusDate: '2026-11-10' }),
      app({ candidateName: 'Bea', hiringManager: 'Mike Torres', status: 'Offer Sent', statusDate: '2026-11-01' }),
      app({ candidateName: 'Abe', hiringManager: 'Mike Torres', status: 'Offer Sent', statusDate: '2026-11-10' }),
      app({ candidateName: 'Yan', hiringManager: 'Mike Torres', status: 'Offer Sent', statusDate: null }),
      app({ candidateName: 'Cal', hiringManager: 'Mike Torres', status: 'Offer Sent', statusDate: null }),
      app({ candidateName: 'Dot', hiringManager: 'adam Example', status: 'New candidate', statusDate: null }),
      app({ candidateName: 'Eve', hiringManager: 'Quiet Manager', status: 'New candidate', statusDate: AS_OF }),
      app({ candidateName: 'Fay', hiringManager: 'Closed Manager', status: 'Rejected', statusDate: '2026-01-01' }),
    ]);
    expect(report.stuckLists.map((l) => l.hiringManager)).toEqual(['adam Example', 'Mike Torres']);
    const mike = report.stuckLists[1];
    expect(mike.items.map((i) => [i.application.candidateName, i.daysStuck])).toEqual([
      ['Bea', 29],
      ['Abe', 20],
      ['Zed', 20],
    ]);
    expect(mike.undated.map((i) => i.application.candidateName)).toEqual(['Cal', 'Yan']);
  });
});

describe('evaluate: Report', () => {
  it('passes through parse Data Check entries first and dataRowCount', () => {
    const parseEntry: DataCheckEntry = { kind: 'duplicate-row', message: 'm', action: 'a', rows: [3, 4] };
    const report = run([app({ status: 'Hired' })], {}, { dataCheck: [parseEntry], dataRowCount: 12 });
    expect(report.dataCheck[0]).toBe(parseEntry);
    expect(kinds(report.dataCheck)).toEqual(['duplicate-row', 'unknown-status']);
    expect(report.dataRowCount).toBe(12);
    expect(report.asOfDate).toBe(AS_OF);
  });

  it('an empty ParseResult gives an empty Report', () => {
    const report = run([]);
    expect(report.stuckLists).toEqual([]);
    expect(report.unassigned).toEqual({ items: [], undated: [], conflicting: [] });
    expect(report.outcomes).toEqual({ stuck: 0, undated: 0, 'on-track': 0, closed: 0, 'unknown-status': 0, conflicting: 0 });
    expect(report.dataCheck).toEqual([]);
  });

  it('stale-export when the newest Status Date is more than 7 days before the As-of Date', () => {
    const at7 = run([app({ statusDate: isoMinus(AS_OF, 7) })]);
    expect(kinds(at7.dataCheck)).not.toContain('stale-export');

    const at8 = run([app({ statusDate: isoMinus(AS_OF, 8) })]);
    const stale = at8.dataCheck.filter((e) => e.kind === 'stale-export');
    expect(stale).toHaveLength(1);
    expect(stale[0].rows).toEqual([]);
    expect(stale[0].message).toContain('22 Nov 2026');
    expect(stale[0].message).toContain('(30 Nov 2026)');
    expect(stale[0].message).not.toContain(AS_OF);
  });

  it('no stale-export when the Export has no Status Dates', () => {
    const report = run([app({ statusDate: null })]);
    expect(kinds(report.dataCheck)).not.toContain('stale-export');
  });

  it('Data Check messages are plain English', () => {
    const report = run([
      app({ status: 'Hired', hiringManager: null, statusDate: '2026-01-01' }),
      app({ status: 'Offer Sent', statusDate: '2026-12-25' }),
    ]);
    expect(kinds(report.dataCheck).sort()).toEqual(['future-date', 'missing-hiring-manager', 'unknown-status']);
    for (const e of report.dataCheck) {
      expect(`${e.message} ${e.action}`).not.toMatch(/\b(null|undefined|parse|row index|invalid)\b/i);
    }
    expectLineWording(report.dataCheck);
  });
});

describe('evaluate: Conflicting Applications (Issue 10)', () => {
  const HEADER = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
  const fromCsv = (lines: string[], opts: Partial<Parameters<typeof evaluate>[2]> = {}) => {
    const p = parseExport([HEADER, ...lines].join('\n'), defaultProfile);
    lastReport = evaluate(p, defaultProfile, { asOfDate: AS_OF, ...opts });
    lastCount = p.applications.length;
    return lastReport;
  };
  const conflictAction = (report: Report) => report.dataCheck.find((e) => e.kind === 'conflicting-rows')!.action;
  const names = (items: { application: { candidateName: string } }[]) => items.map((i) => i.application.candidateName);

  it('puts an Application whose lines name Mike Torres and Dana Wu on both lists, and the action names both', () => {
    const report = fromCsv([
      'Ann Ng,ann@example.com,Plumber,Mike Torres,Offer Sent,2026-11-01,',
      'Ann Ng,ann@example.com,Plumber,dana  wu,Interview Scheduled,2026-11-20,',
    ]);
    expect(report.outcomes).toEqual({ stuck: 0, undated: 0, 'on-track': 0, closed: 0, 'unknown-status': 0, conflicting: 1 });
    expect(report.stuckLists.map((l) => [l.hiringManager, names(l.conflicting), l.items, l.undated])).toEqual([
      ['dana wu', ['Ann Ng'], [], []],
      ['Mike Torres', ['Ann Ng'], [], []],
    ]);
    // Each manager sees all its lines.
    expect(report.stuckLists[0].conflicting[0].application.conflictingLines!.map((l) => l.lines)).toEqual([[2], [3]]);
    expect(report.stuckLists[0].conflicting[0].nextAction).toBe(
      'Check the current Status in Discovered. If an offer is out, follow up on it.',
    );
    expect(conflictAction(report)).toBe("We didn't choose between them. It's on Mike Torres's and dana wu's lists to check.");
    expect(report.unassigned.conflicting).toEqual([]);
  });

  it("names the manager in the action as their Stuck List does", () => {
    const report = fromCsv([
      'Bo Li,bo@example.com,Roofer,MIKE TORRES,Offer Sent,2026-11-01,',
      'Ann Ng,ann@example.com,Plumber,Mike Torres,Offer Sent,2026-11-01,',
      'Ann Ng,ann@example.com,Plumber,Mike Torres,Interview Scheduled,2026-11-20,',
    ]);
    expect(report.stuckLists.map((l) => l.hiringManager)).toEqual(['MIKE TORRES']);
    expect(conflictAction(report)).toBe("We didn't choose between them. It's on MIKE TORRES's list to check.");
  });

  it('puts it on the Unassigned List when no line names a Hiring Manager', () => {
    const report = fromCsv([
      'Ann Ng,ann@example.com,Plumber,,Offer Sent,2026-11-01,',
      'Ann Ng,ann@example.com,Plumber,,New candidate,2026-11-20,',
    ]);
    expect(report.stuckLists).toEqual([]);
    expect(names(report.unassigned.conflicting)).toEqual(['Ann Ng']);
    expect(report.unassigned.items).toEqual([]);
    expect(conflictAction(report)).toBe("We didn't choose between them. It's on the Unassigned List to check.");
    expect(report.dataCheck.find((e) => e.kind === 'missing-hiring-manager')!.rows).toEqual([2, 3]);
  });

  it('uses jobManagerOverrides when no line names a Hiring Manager, and the action says so', () => {
    const report = fromCsv(
      ['Ann Ng,ann@example.com,Plumber,,Offer Sent,2026-11-01,', 'Ann Ng,ann@example.com,Plumber,,New candidate,2026-11-20,'],
      { jobManagerOverrides: { plumber: 'Sam Example' } },
    );
    expect(report.stuckLists.map((l) => [l.hiringManager, names(l.conflicting)])).toEqual([['Sam Example', ['Ann Ng']]]);
    expect(report.unassigned.conflicting).toEqual([]);
    expect(conflictAction(report)).toBe("We didn't choose between them. It's on Sam Example's list to check.");
    expect(report.dataCheck.some((e) => e.kind === 'missing-hiring-manager')).toBe(false);
  });

  it('ignores overrides when a line names a Hiring Manager', () => {
    const report = fromCsv(
      ['Ann Ng,ann@example.com,Plumber,,Offer Sent,2026-11-01,', 'Ann Ng,ann@example.com,Plumber,Dana Wu,New candidate,2026-11-20,'],
      { jobManagerOverrides: { plumber: 'Sam Example' } },
    );
    expect(report.stuckLists.map((l) => l.hiringManager)).toEqual(['Dana Wu']);
    expect(conflictAction(report)).toBe("We didn't choose between them. It's on Dana Wu's list to check.");
  });

  it('a Closed Status line next to an open one is conflicting, not closed or Stuck', () => {
    const report = fromCsv([
      'Ann Ng,ann@example.com,Plumber,Dana Wu,Rejected,2026-11-25,',
      'Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,',
    ]);
    expect(report.outcomes).toMatchObject({ conflicting: 1, closed: 0, stuck: 0 });
    expect(report.stuckLists[0].conflicting[0].application.conflictingLines!.map((l) => l.status)).toEqual(['Offer Sent', 'Rejected']);
  });

  it('an undated line next to a dated one is conflicting, not Undated', () => {
    const report = fromCsv(['Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,,', 'Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,']);
    expect(report.outcomes).toMatchObject({ conflicting: 1, undated: 0, stuck: 0 });
    expect(report.stuckLists[0].undated).toEqual([]);
  });

  it('the same day in different formats is not a conflict', () => {
    const report = fromCsv(['Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,24 Nov 2026,', 'Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,11/24/2026,']);
    expect(report.outcomes).toMatchObject({ conflicting: 0, 'on-track': 1 });
  });

  it('an unknown Status on a line does not stop it being conflicting, and adds no unknown-status entry', () => {
    const report = fromCsv(['Ann Ng,ann@example.com,Plumber,Dana Wu,Hired,2026-11-25,', 'Ann Ng,ann@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,']);
    expect(report.outcomes).toMatchObject({ conflicting: 1, 'unknown-status': 0 });
    expect(kinds(report.dataCheck)).toEqual(['conflicting-rows']);
  });

  it('adds each distinct ifConflicting sentence once, in line order, and never names a Status in code', () => {
    const profile = {
      ...defaultProfile,
      statuses: {
        Alpha: { thresholdDays: 3, reason: 'r', nextAction: 'n', ifConflicting: 'Alpha sentence.' },
        Beta: { thresholdDays: 3, reason: 'r', nextAction: 'n', ifConflicting: 'Beta sentence.' },
        Gamma: { thresholdDays: null, reason: 'r', nextAction: 'n' },
      },
    };
    const p = parseExport(
      [
        HEADER,
        'Ann Ng,ann@example.com,Plumber,Dana Wu,Beta,2026-11-20,',
        'Ann Ng,ann@example.com,Plumber,Dana Wu,Alpha,2026-11-01,',
        'Ann Ng,ann@example.com,Plumber,Dana Wu,beta,2026-11-02,',
        'Ann Ng,ann@example.com,Plumber,Dana Wu,Gamma,2026-11-03,',
      ].join('\n'),
      profile,
    );
    const report = evaluate(p, profile, { asOfDate: AS_OF });
    expect(report.stuckLists[0].conflicting[0].nextAction).toBe('Check the current Status in Discovered. Beta sentence. Alpha sentence.');
    expect(sumOutcomes(report)).toBe(1);
  });

  it('sorts the conflicting list by Candidate name, then job; a manager with only Conflicting Applications gets a list', () => {
    const report = fromCsv([
      'Zed Ox,zed@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01,',
      'Zed Ox,zed@example.com,Plumber,Dana Wu,Rejected,2026-11-02,',
      'Ann Ng,ann@example.com,Roofer,Dana Wu,Offer Sent,2026-11-01,',
      'Ann Ng,ann@example.com,Roofer,Dana Wu,Rejected,2026-11-02,',
      'Ann Ng,ann@example.com,Electrician,Dana Wu,Offer Sent,2026-11-01,',
      'Ann Ng,ann@example.com,Electrician,Dana Wu,Rejected,2026-11-02,',
      'Quiet One,quiet@example.com,Plumber,Mike Torres,Rejected,2026-11-02,',
    ]);
    expect(report.stuckLists.map((l) => l.hiringManager)).toEqual(['Dana Wu']);
    expect(report.stuckLists[0].conflicting.map((i) => [i.application.candidateName, i.application.jobTitle])).toEqual([
      ['Ann Ng', 'Electrician'],
      ['Ann Ng', 'Roofer'],
      ['Zed Ox', 'Plumber'],
    ]);
    expect(report.outcomes).toMatchObject({ conflicting: 3, closed: 1 });
  });
});
