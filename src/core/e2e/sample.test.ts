// The sample Export with As-of Date 30 Nov 2026. Every expected list below was worked out by hand
// from the rules table in docs/definition-of-done.md, not copied from the tool's output.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StuckItem } from '../index';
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
 * Working for the three Candidates the Issue asks about (Days Stuck = days from Status Date to 30 Nov 2026;
 * Stuck when Days Stuck > Threshold):
 *
 * Tara Reyes (HVAC Technician, Mike Torres): two rows for one Application. Line 24 says New candidate on
 *   30 Nov; line 25 says Offer Sent on 24 Nov. Newest Status Date wins → New candidate, 30 Nov.
 *   Days Stuck = 0, Threshold 7, 0 ≤ 7 → on track. Not on any list (the older Offer Sent row would have
 *   been 6 days, also on track).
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
  });

  it('gives the hand-worked Unassigned List', () => {
    expect(rows(report.unassigned.items)).toEqual(UNASSIGNED_STUCK);
    expect(rows(report.unassigned.undated)).toEqual(UNASSIGNED_UNDATED);
  });

  it('counts every outcome', () => {
    // 44 Applications (47 lines less Hana Lee's copy, Rosa Lopez's and Tara Reyes's conflicting rows).
    // Stuck 11 + 4 + 5 = 20; Undated 2 + 2 + 1 = 5; Closed: Jade Lee, Eli Santos, Quinn Brown, Fay Lopez = 4;
    // on track: the other 15.
    expect(report.outcomes).toEqual({ stuck: 20, undated: 5, 'on-track': 15, closed: 4, 'unknown-status': 0 });
  });

  it('reports the expected Data Check kinds in plain English', () => {
    expect(kindsOf(report)).toEqual(['conflicting-rows', 'duplicate-row', 'missing-hiring-manager', 'missing-status-date', 'multiple-jobs']);
    expectPlainEnglish(report);
  });
});
