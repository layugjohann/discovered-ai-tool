# Stuck Candidates

Turns a customer's weekly applicant export from Discovered into one list per hiring manager of candidates whose hiring process has stalled, with a reason, a day count and a next action.

## People

**Office Manager**:
The customer's staff member who runs the weekly export and sends each Hiring Manager their list. The primary user of the tool.
_Avoid_: admin, user

**Hiring Manager**:
A person at the customer who owns one or more jobs and receives a Stuck List. Named in the export's "Hiring Manager" column.
_Avoid_: recruiter, owner

**Discovered Reviewer**:
The person at Discovered evaluating this exercise; the recipient of questions about the export and the customer.
_Avoid_: hiring manager (reserved for the customer's staff)

## Records

**Export**:
One CSV file the Office Manager downloads from Discovered, holding one or more Lines per Application.
_Avoid_: report, spreadsheet, dump

**Line**:
One line of the Export, counted from 1 with the header as line 1. How the Data Check points the Office Manager to a problem.
_Avoid_: row, record

**Candidate**:
A person who has applied, identified by email address (by name when email is missing). One Candidate may have several Applications.
_Avoid_: applicant, person

**Application**:
One Candidate applying to one job. The unit that is judged Stuck or not.
_Avoid_: candidate (when the job matters), row

**Status**:
The stage an Application is in, as named by Discovered (e.g. "Assessment Completed", "Interview Requested").
_Avoid_: stage, state

**Status Date**:
The date an Application entered its current Status.
_Avoid_: updated date, last activity

**Closed Status**:
A Status after which an Application can never be Stuck (e.g. "Rejected").
_Avoid_: terminal, final

## Judgements

**Stuck**:
An Application that has stayed in an open Status longer than that Status's Threshold, so someone at the customer needs to act.
_Avoid_: stale, stalled, overdue

**Threshold**:
The number of days an Application may sit in a given Status before it is Stuck.
_Avoid_: SLA, limit

**Days Stuck**:
Whole days between the Status Date and the As-of Date.
_Avoid_: age, days waiting

**As-of Date**:
The date Days Stuck is counted up to; defaults to the newest Status Date in the Export.
_Avoid_: today, run date, report date

**Next Action**:
The single suggested step a Hiring Manager should take to unstick an Application.
_Avoid_: recommendation, to-do

**Undated Application**:
An Application in an open Status with no readable Status Date; it might be Stuck but its Days Stuck is unknown.
_Avoid_: invalid row

**Conflicting Application**:
An Application whose Lines disagree on Status or Status Date. The tool does not choose between them, and does not judge it Stuck or not; the Hiring Manager checks which is right.
_Avoid_: duplicate, conflict row

## Outputs

**Stuck List**:
One Hiring Manager's Stuck, Undated and Conflicting Applications, delivered as an email draft. The draft names the 50 longest-waiting Stuck Applications and counts the rest by Status, then lists the Undated and the Conflicting Applications separately (each up to 50); the page shows them all.
_Avoid_: report, digest

**Unassigned List**:
Stuck, Undated and Conflicting Applications with no Hiring Manager, shown to the Office Manager to route by hand.
_Avoid_: orphans, unknown

**Data Check**:
The Office Manager's summary of every problem found in the Export (duplicates, conflicts, unreadable dates, unknown Statuses, unseen columns) and what the tool did about each.
_Avoid_: errors, warnings, log

**Customer Profile**:
The per-customer settings — column names, Status meanings, Thresholds, Next Action wording — that let one tool serve many customers.
_Avoid_: config, settings, tenant
