# Spec: Stuck Candidates

Read first: [GLOSSARY.md](../../GLOSSARY.md), [docs/definition-of-done.md](../../docs/definition-of-done.md), [ADR-0001](../../docs/adr/0001-browser-only-no-server.md). Use glossary terms in code, tests and UI copy.

## Goal

The Office Manager opens one page, drops in a Discovered Export (CSV), and gets one ready-to-send email draft per Hiring Manager listing their Stuck Applications (reason, Days Stuck, Next Action) and, first, any Conflicting Applications to check, plus an Unassigned List and a plain-English Data Check. Everything runs in the browser; no data leaves the machine.

Sample input: `docs/samples/sample_export.csv`.

## Stack

- Vite + React + TypeScript + Tailwind. Vitest for tests. Papa Parse for CSV. No other runtime dependencies without a reason written in the PR/issue comments.
- `src/core/`: pure TypeScript, **no React, no DOM, no `Date.now()`**. Everything the rules need is passed in.
- `src/app/`: React UI, depends on `src/core/` only through `src/core/index.ts`.
- `profiles/default.json`: the Customer Profile. No customer-specific strings (status names, thresholds, column names, next-action wording) in code.
- Build output: one self-contained `dist/stuck-candidates.html` (via `vite-plugin-singlefile`) that works when opened from `file://`.

## Contracts (set by Issue 01; a later Issue that needs to change one must say so in its summary, not change it quietly)

```ts
// src/core/types.ts
export type IsoDate = string; // 'YYYY-MM-DD'. Never JS Date in contracts (timezone bugs).

export type ColumnKey =
  | 'candidateName' | 'email' | 'jobTitle' | 'hiringManager'
  | 'status' | 'statusDate' | 'assessmentScore';

export interface StatusRule {
  thresholdDays: number | null; // null = Closed Status
  reason: string;               // e.g. "Finished the assessment, nobody has called"
  nextAction: string;           // e.g. "Call the candidate"
  ifConflicting?: string;       // added by Issue 10: appended to a Conflicting Application's Next Action when
                                // one of its lines has this Status, e.g. "If an offer is out, follow up on it."
}

export interface CustomerProfile {
  name: string;
  columns: Record<ColumnKey, string[]>;   // aliases; matched case/space/punctuation-insensitively
  requiredColumns: ColumnKey[];           // file is rejected (with a Data Check entry) if any is missing
  dateOrder: 'MDY' | 'DMY';               // default for ambiguous slash dates
  statuses: Record<string, StatusRule>;   // keys matched case/space-insensitively
}

export interface Application {
  id: string;                    // stable: candidateKey + '|' + normalized job title
  candidateKey: string;          // lower-cased email, else 'name:' + normalized name
  candidateName: string;
  email: string | null;
  jobTitle: string;
  hiringManager: string | null;  // trimmed; blank → null
  status: string;                // as written in the Export (trimmed)
  statusDate: IsoDate | null;    // null when blank or unreadable
  assessmentScore: number | null;
  sourceRows: number[];          // 1-based line numbers in the CSV (header = line 1)
  extra: Record<string, string>; // columns the profile doesn't know
  conflictingLines: ConflictingLine[] | null; // added by Issue 10. Set when the Application's lines disagree on Status
                                 // or Status Date (a Conflicting Application); null otherwise. When set, status,
                                 // statusDate and hiringManager above are the newest line's, for display only:
                                 // evaluate never judges a Conflicting Application by them.
}

/** What one or more identical lines of a Conflicting Application say. Added by Issue 10. */
export interface ConflictingLine {
  lines: number[];               // the line numbers that say this (exact copies share one entry)
  status: string;                // as written in the Export (trimmed)
  statusDate: IsoDate | null;    // null when blank or unreadable
  rawDate: string;               // as written, for showing an unreadable date
  hiringManager: string | null;
}
// Application.conflictingLines is sorted oldest Status Date first, undated last, ties by first line number.

export type DataCheckKind =
  | 'empty-file' | 'missing-required-column' | 'unknown-column'
  | 'blank-row' | 'duplicate-row' | 'conflicting-rows' | 'multiple-jobs'
  | 'missing-hiring-manager' | 'missing-status-date' | 'unreadable-date'
  | 'date-order-assumed' | 'future-date' | 'unknown-status' | 'missing-status' | 'missing-email'
  | 'stale-export';                 // 'missing-status' added by Issue 08

export interface DataCheckEntry {
  kind: DataCheckKind;
  message: string;   // plain English for the Office Manager, no jargon; says "line", never "row"
  action: string;    // what the tool did about it, e.g. "We kept one."
  rows: number[];    // CSV line numbers; [] when file-level. The UI shows these once, so message/action
                     // name line numbers only when they say more than `rows` (e.g. "We kept 'Offer Sent' from line 7")
}

export interface ParseResult {
  applications: Application[];
  dataCheck: DataCheckEntry[];
  dataRowCount: number;           // non-header lines, including blank/dropped ones
  unknownColumns: string[];
  newestStatusDate: IsoDate | null;
}

export type Outcome = 'stuck' | 'undated' | 'on-track' | 'closed' | 'unknown-status' | 'conflicting'; // 'conflicting' added by Issue 10

export interface StuckItem {
  application: Application;
  outcome: 'stuck' | 'undated';
  reason: string;
  daysStuck: number | null;      // null only when undated
  thresholdDays: number;
  nextAction: string;
}

/** A Conflicting Application on a list. Added by Issue 10. */
export interface ConflictItem {
  application: Application;       // application.conflictingLines is never null here
  nextAction: string;             // "Check the current Status in Discovered." + the lines' ifConflicting sentences
}

export interface StuckList {
  hiringManager: string;          // display name from the Export
  items: StuckItem[];             // stuck, sorted daysStuck desc, then candidateName
  undated: StuckItem[];           // sorted by candidateName
  conflicting: ConflictItem[];    // added by Issue 10; sorted by candidateName, then jobTitle
}

export interface Report {
  asOfDate: IsoDate;
  stuckLists: StuckList[];        // sorted by hiringManager; managers with no Stuck, Undated or Conflicting
                                  // Application are omitted
  unassigned: { items: StuckItem[]; undated: StuckItem[]; conflicting: ConflictItem[] };
  outcomes: Record<Outcome, number>;  // counts of Applications
  dataCheck: DataCheckEntry[];    // parse entries + evaluation entries
  dataRowCount: number;
}

export interface EvaluateOptions {
  asOfDate: IsoDate;
  jobManagerOverrides?: Record<string, string>; // normalized job title → Hiring Manager, applied only when hiringManager is null
}

export interface EmailDraft {
  to: string | null;
  subject: string;
  text: string;
  html: string;
  eml: string;                   // unsent draft (X-Unsent: 1) for Outlook; no Date/From headers, the mail client adds them
}
```

```ts
// src/core/index.ts exports exactly:
parseExport(csvText: string, profile: CustomerProfile): ParseResult
evaluate(parsed: ParseResult, profile: CustomerProfile, opts: EvaluateOptions): Report
renderEmail(list: StuckList, opts: { asOfDate: IsoDate; to: string | null; fromName?: string }): EmailDraft
  // the draft names at most 50 Conflicting, 50 Stuck and 50 Undated Applications (Issues 08, 10); see Behaviour: Email cap
defaultProfile: CustomerProfile
// plus all types
```

## Behaviour (decided; see definition-of-done for the rules table)

- **Columns**: matched by alias, any order. Unknown columns → kept in `extra`, one `unknown-column` entry. Several columns matching one field → the first alias in the profile wins; the others are treated as unknown columns. A row with more cells than there are headings → the extra values are kept in `extra` and reported (as `unknown-column`, naming the lines). Missing required column → one `missing-required-column` entry whose `rows` lists every data line, and no Applications.
- **Empty file** (0 bytes, whitespace only, or header only) → `empty-file` entry, empty Report, no crash.
- **Blank rows** → dropped with a `blank-row` entry listing line numbers.
- **Dates**: accept `YYYY-MM-DD`, `D Mon YYYY` / `D Month YYYY`, `M/D/YYYY` or `D/M/YYYY`. Slash order decided once per file: any first part > 12 → DMY; any second part > 12 → MDY; both seen → each date parsed by whichever order is valid, and noted; neither → profile `dateOrder`, with a `date-order-assumed` entry. Unreadable → `statusDate: null` + `unreadable-date`. Dates after the As-of Date → `future-date` entry (still evaluated with Days Stuck 0).
- **Duplicates**: identical rows (after trimming/normalizing) → merged, `duplicate-row`. Same Candidate on several jobs → kept separately, one `multiple-jobs` info entry.
- **Conflicting Applications** (Issue 10; replaces "newest Status Date wins"): lines for one Application that disagree on **Status or Status Date** make a Conflicting Application. The tool does not choose between them. This includes a line with a Closed Status next to an open one, and an undated line next to a dated one. Lines are compared after normalizing, so "24 Nov 2026" and "2026-11-24" agree. The Application keeps every version in `conflictingLines` and gets the `conflicting` outcome: never Stuck, Undated, on track or Closed, never dropped.
  - **Who sees it**: every distinct Hiring Manager named on its lines (after trimming and normalizing, as for Stuck Lists), each seeing all its lines. Lines with no Hiring Manager add no one. If no line names one, `jobManagerOverrides` applies as for any Application; if there is still none, it goes on the Unassigned List.
  - **Next Action**: "Check the current Status in Discovered." followed by the `ifConflicting` sentence of each distinct Status among its lines that has one, in line order. The default profile gives Offer Sent `"ifConflicting": "If an offer is out, follow up on it."`; no Status name is written in code.
  - **Data Check**: one `conflicting-rows` entry per Conflicting Application. The message lists what each line says, as today ("Tara Reyes (HVAC Technician) appears on 2 lines with different details: line 24 says 'New candidate' on 30 Nov 2026 and line 25 says 'Offer Sent' on 24 Nov 2026."). The action names where it went: "We didn't choose between them. It's on Mike Torres's list to check.", "…on Mike Torres's and Dana Wu's lists to check." or "…on the Unassigned List to check." A sentence about extra-column values not kept is added only when such values really were dropped.
  - **Lines that differ only in other columns** (Hiring Manager, Assessment Score, unknown columns) with the same Status and Status Date are not a Conflicting Application: unchanged from before, the later line's values are kept and `conflicting-rows` says what was kept.
- **Evaluation**: a Conflicting Application → `conflicting` (above), before any rule below. Status not in profile → `unknown-status` outcome + entry, never Stuck, never dropped. Blank Status → `unknown-status` outcome too, but its entry is `missing-status` ("has no Status"), not `unknown-status`. Closed → `closed`. Open + no date → `undated`. Open + days > threshold → `stuck`. Else `on-track`. Days Stuck = whole days from Status Date to As-of Date (UTC date arithmetic).
- **Assignment**: Application with no Hiring Manager (after overrides) → Unassigned List + `missing-hiring-manager` entry.
- **Stale export**: newest Status Date more than 7 days before the As-of Date → `stale-export` entry (UI decides whether to show a banner; core only reports).
- **Accounting invariant** (unchanged by Issue 10; a Conflicting Application's `sourceRows` lists all its lines): every data line number appears in exactly one of: an Application's `sourceRows`, a `blank-row` entry, or the `missing-required-column` entry. And `sum(outcomes) === applications.length`. A test enforces this on every fixture.
- **Data Check wording**: messages and actions say "line" (a Line of the Export), never "row", and capitalise glossary terms (Application, Candidate, Status, Status Date, Hiring Manager). They don't repeat the entry's own `rows` (the UI shows them once): "2 lines were exact copies of each other.", not "(lines 5 and 47)". Line numbers that say more than `rows` stay, e.g. which line says what in `conflicting-rows`, "We kept 'Offer Sent' from line 7", or which lines of an `unknown-column` entry had extra values and which an unreadable score.
- **Email: Conflicting Applications first** (Issue 10): when the list has any, the draft opens (after "Hi Mike,") with the heading "Check these first: lines disagree in the export" and the intro "The export has different Statuses or dates for these. We haven't guessed which is right. Please check them in Discovered." Each item shows the Candidate line as for Stuck items, then the job, "the export has different Statuses for this job" (or "…different dates…" when only the Status Date differs), one sub-line per `ConflictingLine` in order, then the Next Action:

  ```
  Tara Reyes (tara.reyes@example.com)
    - HVAC Technician: the export has different Statuses for this job
      · Offer Sent, 24 Nov 2026 (line 25)
      · New candidate, 30 Nov 2026 (line 24)
      Next: Check the current Status in Discovered. If an offer is out, follow up on it.
  ```

  An undated line reads "Offer Sent, no date recorded (line 9)"; an unreadable one shows the date as written. No Days Stuck is shown. Capped at 50, sorted as in `StuckList.conflicting`, with "…and N more Conflicting Applications to check." if there are more. Then the Stuck section as below. When the list has Conflicting Applications but nothing Stuck, the Stuck intro is replaced by "No Candidates are Stuck this week (as of …)." (or the existing Undated wording if there are Undated Applications).
- **Email cap**: the draft names the 50 longest-waiting Stuck Applications (the Stuck List's order: Days Stuck desc, then name). If there are more, one line follows: "…and 2,527 more Stuck Applications: 912 Interview Scheduled, 688 Send Assessment, …", Statuses ordered by count, largest first (ties by name). Then "Check these: no date recorded" lists the Undated Applications, capped separately at 50 with the same kind of "…and N more Undated Applications: …" line. No "ask for the full list" sentence. Text, HTML and `.eml` agree. `StuckList` is unchanged: the cap is only in the draft; the page shows every Application.
- **Email wording**: subject "Stuck Candidates for Mike Torres — week of Mon 30 Nov 2026". The intro reads "This Candidate has been waiting too long for a next step (as of …)." or "These Candidates have …"; with only Undated Applications it reads "No Candidates are Stuck this week, but some have no date recorded (as of …)." Glossary terms are capitalised and nothing says "overdue". Statuses with equal counts in a "…and N more" line are ordered by name with a locale-independent comparison, so the draft is the same on every machine.
- **Email draft**: `eml` is a draft, not a sent message. It has `X-Unsent: 1` so Outlook opens it ready to edit and send, and it leaves out `Date` and `From`, which the mail client fills in (core cannot read the clock or know the sender). Apple Mail ignores `X-Unsent` and opens the file as a received message; the UI's **Copy email text** button is the fallback there, and the README says so.
- **Scale**: 10,000-row file parses and evaluates in under 2 seconds in Vitest on a laptop.

## UI (the workspace layout, Issue 09)

One Stuck List is on screen at a time, so the page stays usable on a 12,000-line Export. Tailwind only, no component library or web fonts, light theme with one accent colour (indigo) and an "SC" mark. Copy says "Line", never "row", capitalises glossary terms, and never says "overdue", "limit" or "stale".

- **Start screen** (no file loaded): a headline explaining the tool, "Your file never leaves this computer", a large drop zone (click, Enter or Space opens the file chooser), and **Try it with the sample file**, which loads the bundled `docs/samples/sample_export.csv`. A wrong file type, an empty file or a missing required column is explained here; the missing-column message adds "All N lines skipped (lines 2–N)."
- **Header**: the mark and title, the file name with **Change file** (back to the start screen), an **As of …** chip that opens a popover with the three As-of Date choices (newest Status Date in the file, today, pick a date; Escape closes it), and "Stays on this computer". A `stale-export` entry shows as a thin banner under the header.
- **Headline sentence** above the content: "25 Applications are waiting on 2 Hiring Managers.", plus how many have no Hiring Manager, then a one-line summary (lines read, Applications, Stuck, no date recorded, "N to check: lines disagree"). Sidebar counts include Conflicting Applications.
- **Sidebar** (`nav` "Lists"; the current item has `aria-current="page"`): **Hiring Managers**, each with initials, name and count of Stuck and Undated Applications, an amber dot while no email address is saved, and a ✓ "Drafted" mark once that draft has been downloaded or copied (in memory only; reset when a new file is loaded). **Needs you**: Unassigned List (count of Applications) and Data Check (count of kinds). **Reference**: Rules (the Customer Profile's Statuses, Thresholds, reasons and Next Actions). Below `md` width the sidebar is a select ("Show") above the content.
- **A Hiring Manager's page**: name and counts; the email address field (remembered in this browser) next to **Copy email text** and **Download email draft** (primary). Two tabs (arrow keys move between them):
  - **Candidates**: Conflicting Applications come first, under "Check these first: lines disagree in the export": Candidate, Job, what each line says (Status, Status Date, line number) and Next Action (Issue 10). Then a table of Candidate (name, email), Job and Status (with the reason), Days Stuck ("11 days · Threshold 3", no severity badge) and Next Action. A Candidate with several jobs is one row header spanning their jobs, marked "(2 jobs)"; grouping is within each page of 50, so the first 50 shown are exactly the 50 the email names. Undated Applications follow under "Check these: no date recorded". Each table shows 50 Applications, then "Show 50 more", with a footer such as "Showing 50 of 2,577. The email names these 50 and counts the rest."
  - **Email preview**: To, Subject and the HTML draft in a `sandbox=""` iframe, exactly what `renderEmail` produces.
- **Unassigned List page**: Conflicting Applications with no Hiring Manager are listed with the rest, showing each line's Status and Status Date (Issue 10); grouped by job; each job has "Choose a Hiring Manager" and **Assign**, and assigned jobs are listed with **Undo**. Assigning moves the job's Applications onto that manager's Stuck List and updates the sidebar counts; the choice is remembered in this browser.
- **Data Check page**: a one-line tally of kinds with counts, then one collapsible group per kind. A group's heading shows its title, its count and the combined lines as ranges ("lines 4–9, 22, …"). The body shows each entry's message, "What we did: …" and its lines as ranges, 20 entries at a time with **Show more**. No cap on line numbers: ranges keep them short. Blank Status (`missing-status`) has its own heading, "No Status".

## Out of scope (first version)

Sending email, any server, editing the Customer Profile in the UI, reading from the Discovered API, multi-user sharing of settings.
