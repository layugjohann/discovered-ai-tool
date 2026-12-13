// The sample Export with As-of Date 30 Nov 2026. Every expected list below was worked out by hand
// from the rules table in docs/definition-of-done.md, not copied from the tool's output.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderEmail } from '../index';
import type { ConflictItem, StuckItem } from '../index';
import { expectAccounting, expectPlainEnglish, kindsOf, run } from './helpers';

const sample = readFileSync(resolve(__dirname, '../../../docs/samples/sample_export.csv'), 'utf8');
const { parsed, report } = run(sample, '2026-11-30');

// Next Actions, copied from the rules table (definition-of-done.md).
const NEW = 'Review the application and send the assessment'; // New candidate, Threshold 7
const SEND = 'Check the assessment was sent; resend or nudge the candidate'; // Send Assessment, 7
const DONE = 'Call the candidate'; // Assessment Completed, 3
const INVITED = 'Call them to book an interview time'; // Interview Requested, 3
const INTERVIEWED = 'Record the interview outcome: offer or reject'; // Interview Scheduled, 7
const OFFER = 'Follow up on the offer'; // Offer Sent, 7

const rows = (items: StuckItem[]) => items.map((i) => [i.application.candidateName, i.application.jobTitle, i.daysStuck, i.nextAction]);

/*
 * Working for the Candidates the Issues ask about (Days Stuck = days from Status Date to 30 Nov 2026;
 * Stuck when Days Stuck > Threshold):
 *
 * Tara Reyes (HVAC Technician, Mike Torres): two lines for one Application. Line 24 says New candidate on
 *   30 Nov 2026; line 25 says Offer Sent on 24 Nov 2026. They disagree on Status (and on Status Date), so
 *   this is a Conflicting Application (Issue 10): the tool does not choose a line and does not judge it
 *   Stuck or on track. Both lines name Mike Torres, so it goes on his `conflicting` list only. Its lines,
 *   oldest Status Date first: Offer Sent 2026-11-24 (line 25), then New candidate 2026-11-30 (line 24).
 *   Next Action: "Check the current Status in Discovered." plus Offer Sent's ifConflicting sentence,
 *   "If an offer is out, follow up on it." (New candidate has none.) An offer may be out: that is why it
 *   comes first in his email. (Before Issue 10 the newer line won: New candidate, 0 days, on track, and
 *   the email never mentioned the offer.)
 *
 * Rosa Lopez: one Candidate (rosa.lopez@example.com), two Applications:
 *   - Plumber, Mike Torres: line 6 says Interview Scheduled on 2026-11-17 (Assessment Score 85); line 48
 *     says New candidate on 2026-11-28 (no score). They disagree on Status, so a Conflicting Application on
 *     Mike Torres's list. Lines oldest first: Interview Scheduled 2026-11-17 (line 6), New candidate
 *     2026-11-28 (line 48). Neither Status has an ifConflicting sentence, so the Next Action is just
 *     "Check the current Status in Discovered." (Before Issue 10: New candidate, 2 days, on track.)
 *   - HVAC Technician, Mike Torres, Assessment Completed, 12 Nov 2026 (line 7) → 18 days > 3 → Stuck.
 *
 * Hana Lee (HVAC Technician, Mike Torres): lines 5 and 47 are exact copies (Send Assessment, 12 Nov 2026),
 *   so they agree: one ordinary Application, 18 days > 7 → Stuck. Not a Conflicting Application.
 *
 * Lena Lee: one Candidate (lena.lee@example.com), three Applications, kept separately:
 *   - HVAC Technician, Mike Torres, Interview Requested, no Status Date (line 3) → open Status with no
 *     date → Undated, on Mike Torres's list.
 *   - Electrician, no Hiring Manager, Interview Scheduled, 2026-11-20 (line 21) → 10 days > 7 → Stuck,
 *     on the Unassigned List.
 *   - Plumber, Mike Torres, Interview Requested, 2026-11-15 (line 26) → 15 days > 3 → Stuck, Mike Torres.
 *
 * Pia Lee: one Candidate (pia.lee@example.com), two Applications:
 *   - Customer Service Rep, Dana Wu, Interview Requested, no Status Date (line 20) → Undated, Dana Wu.
 *   - Electrician, no Hiring Manager, Assessment Completed, 11/30/2026 (line 35). The file's slash dates
 *     include 11/18/2026 (second part > 12), so they are month first → 30 Nov. 0 days ≤ 3 → on track,
 *     so not on the Unassigned List even though it has no Hiring Manager.
 *
 * Sorting: Stuck items by Days Stuck (most first), then by name; Undated by name.
 */
const DANA_STUCK = [
  ['Kai Lopez', 'Office Assistant', 20, INTERVIEWED], //    Interview Scheduled 2026-11-10
  ['Ana Kim', 'Customer Service Rep', 19, SEND], //         Send Assessment 2026-11-11
  ['Pia Patel', 'Customer Service Rep', 19, OFFER], //      Offer Sent 11/11/2026
  ['Nia Brown', 'Office Assistant', 18, SEND], //           Send Assessment 11/12/2026 (month first)
  ['Sam Santos', 'Office Assistant', 16, INTERVIEWED], //   Interview Scheduled 2026-11-14
  ['Dev Garcia', 'Customer Service Rep', 15, OFFER], //     Offer Sent 2026-11-15
  ['Carla Garcia', 'Office Assistant', 12, OFFER], //       Offer Sent 18 Nov 2026
  ['Omar Patel', 'Office Assistant', 11, DONE], //          Assessment Completed 2026-11-19
  ['Tara Lee', 'Office Assistant', 11, SEND], //            Send Assessment 2026-11-19
  ['Ana Patel', 'Customer Service Rep', 9, INTERVIEWED], // Interview Scheduled 21 Nov 2026
  ['Ivan Santos', 'Office Assistant', 4, DONE], //          Assessment Completed 2026-11-26 (4 > 3)
];
const DANA_UNDATED = [
  ['Pia Lee', 'Customer Service Rep', null, INVITED],
  ['Quinn Santos', 'Office Assistant', null, SEND],
];
const MIKE_STUCK = [
  ['Kai Brown', 'Plumber', 19, INVITED], //               Interview Requested 11/11/2026
  ['Hana Lee', 'HVAC Technician', 18, SEND], //           Send Assessment 12 Nov 2026 (lines 5 and 47, exact copies)
  ['Rosa Lopez', 'HVAC Technician', 18, DONE], //         Assessment Completed 12 Nov 2026
  ['Lena Lee', 'Plumber', 15, INVITED], //                Interview Requested 2026-11-15
];
const MIKE_UNDATED = [
  ['Carla Nguyen', 'HVAC Technician', null, INTERVIEWED],
  ['Lena Lee', 'HVAC Technician', null, INVITED],
];
const UNASSIGNED_STUCK = [
  ['Hana Nguyen', 'Electrician', 15, NEW], //   New candidate 11/15/2026
  ['Ben Kim', 'Electrician', 12, NEW], //       New candidate 11/18/2026
  ['Lena Lee', 'Electrician', 10, INTERVIEWED], // Interview Scheduled 2026-11-20
  ['Hana Smith', 'Electrician', 9, DONE], //    Assessment Completed 21 Nov 2026
  ['Eli Garcia', 'Electrician', 8, DONE], //    Assessment Completed 22 Nov 2026
];
const UNASSIGNED_UNDATED = [['Eli Kim', 'Electrician', null, OFFER]];
const CHECK = 'Check the current Status in Discovered.';
const MIKE_CONFLICTING = [
  [
    'Rosa Lopez', 'Plumber',
    [['Interview Scheduled', '2026-11-17', [6]], ['New candidate', '2026-11-28', [48]]],
    CHECK,
  ],
  [
    'Tara Reyes', 'HVAC Technician',
    [['Offer Sent', '2026-11-24', [25]], ['New candidate', '2026-11-30', [24]]],
    `${CHECK} If an offer is out, follow up on it.`,
  ],
];

const conflicts = (items: ConflictItem[]) =>
  items.map((i) => [
    i.application.candidateName,
    i.application.jobTitle,
    i.application.conflictingLines!.map((l) => [l.status, l.statusDate, l.lines]),
    i.nextAction,
  ]);

describe('sample Export, As-of Date 30 Nov 2026', () => {
  it('accounts for all 47 data lines', () => {
    expectAccounting({ parsed, report }, Array.from({ length: 47 }, (_, i) => i + 2));
  });

  it('gives Dana Wu and Mike Torres the hand-worked Stuck Lists', () => {
    expect(report.stuckLists.map((l) => l.hiringManager)).toEqual(['Dana Wu', 'Mike Torres']);
    const [dana, mike] = report.stuckLists;
    expect(rows(dana.items)).toEqual(DANA_STUCK);
    expect(rows(dana.undated)).toEqual(DANA_UNDATED);
    expect(rows(mike.items)).toEqual(MIKE_STUCK);
    expect(rows(mike.undated)).toEqual(MIKE_UNDATED);
    expect(dana.conflicting).toEqual([]);
  });

  it("puts Rosa Lopez (Plumber) and Tara Reyes on Mike Torres's conflicting list, without choosing a line", () => {
    const mike = report.stuckLists.find((l) => l.hiringManager === 'Mike Torres')!;
    expect(conflicts(mike.conflicting)).toEqual(MIKE_CONFLICTING);
    expect(report.unassigned.conflicting).toEqual([]);
  });

  it("does not make Hana Lee's exact copies (lines 5 and 47) a Conflicting Application", () => {
    const hana = parsed.applications.find((a) => a.candidateName === 'Hana Lee')!;
    expect(hana.sourceRows).toEqual([5, 47]);
    expect(hana.conflictingLines).toBeNull();
  });

  it("opens Mike Torres's email with the lines that disagree, Tara Reyes's possible offer included", () => {
    const mike = report.stuckLists.find((l) => l.hiringManager === 'Mike Torres')!;
    const lines = renderEmail(mike, { asOfDate: '2026-11-30', to: null }).text.split('\n');
    const checkFirst = lines.indexOf('Check these first: lines disagree in the export');
    const tara = lines.indexOf('Tara Reyes (tara.reyes@example.com)');
    const firstStuck = lines.indexOf('Kai Brown (kai.brown@example.com)'); // MIKE_STUCK[0]
    expect(checkFirst).toBeGreaterThan(0);
    expect(tara).toBeGreaterThan(checkFirst);
    expect(firstStuck).toBeGreaterThan(tara);
    expect(lines.slice(tara + 1, tara + 5)).toEqual([
      '  - HVAC Technician: the export has different Statuses for this job',
      '    · Offer Sent, 24 Nov 2026 (line 25)',
      '    · New candidate, 30 Nov 2026 (line 24)',
      `    Next: ${CHECK} If an offer is out, follow up on it.`,
    ]);
  });

  it('gives the hand-worked Unassigned List', () => {
    expect(rows(report.unassigned.items)).toEqual(UNASSIGNED_STUCK);
    expect(rows(report.unassigned.undated)).toEqual(UNASSIGNED_UNDATED);
  });

  it('counts every outcome', () => {
    // 44 Applications (47 lines; Hana Lee's 2 lines, Rosa Lopez's 2 Plumber lines and Tara Reyes's 2 lines
    // are one Application each). Stuck 11 + 4 + 5 = 20; Undated 2 + 2 + 1 = 5; Conflicting: Rosa Lopez
    // (Plumber) and Tara Reyes = 2; Closed: Jade Lee, Eli Santos, Quinn Brown, Fay Lopez = 4;
    // on track: the other 44 - 20 - 5 - 2 - 4 = 13.
    expect(report.outcomes).toEqual({ stuck: 20, undated: 5, 'on-track': 13, closed: 4, 'unknown-status': 0, conflicting: 2 });
  });

  it('reports the expected Data Check kinds in plain English', () => {
    expect(kindsOf(report)).toEqual(['conflicting-rows', 'duplicate-row', 'missing-hiring-manager', 'missing-status-date', 'multiple-jobs']);
    expectPlainEnglish(report);
  });
});
