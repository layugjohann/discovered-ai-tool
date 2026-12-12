# Spec: Stuck Candidates

Read first: [GLOSSARY.md](../../GLOSSARY.md), [docs/definition-of-done.md](../../docs/definition-of-done.md), [ADR-0001](../../docs/adr/0001-browser-only-no-server.md). Use glossary terms in code, tests and UI copy.

## Goal

The Office Manager opens one page, drops in a Discovered Export (CSV), and gets one ready-to-send email draft per Hiring Manager listing their Stuck Applications (reason, Days Stuck, Next Action), plus an Unassigned List and a plain-English Data Check. Everything runs in the browser; no data leaves the machine.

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
}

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

export type Outcome = 'stuck' | 'undated' | 'on-track' | 'closed' | 'unknown-status';

export interface StuckItem {
  application: Application;
  outcome: 'stuck' | 'undated';
  reason: string;
  daysStuck: number | null;      // null only when undated
  thresholdDays: number;
  nextAction: string;
}

export interface StuckList {
  hiringManager: string;          // display name from the Export
  items: StuckItem[];             // stuck, sorted daysStuck desc, then candidateName
  undated: StuckItem[];           // sorted by candidateName
}

export interface Report {
  asOfDate: IsoDate;
  stuckLists: StuckList[];        // sorted by hiringManager; managers with nothing stuck are omitted
  unassigned: { items: StuckItem[]; undated: StuckItem[] };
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
  // the draft names at most 50 Stuck and 50 Undated Applications (Issue 08); see Behaviour: Email draft
defaultProfile: CustomerProfile
// plus all types
```

## Behaviour (decided; see definition-of-done for the rules table)

- **Columns**: matched by alias, any order. Unknown columns → kept in `extra`, one `unknown-column` entry. Several columns matching one field → the first alias in the profile wins; the others are treated as unknown columns. A row with more cells than there are headings → the extra values are kept in `extra` and reported (as `unknown-column`, naming the lines). Missing required column → one `missing-required-column` entry whose `rows` lists every data line, and no Applications.
- **Empty file** (0 bytes, whitespace only, or header only) → `empty-file` entry, empty Report, no crash.
- **Blank rows** → dropped with a `blank-row` entry listing line numbers.
- **Dates**: accept `YYYY-MM-DD`, `D Mon YYYY` / `D Month YYYY`, `M/D/YYYY` or `D/M/YYYY`. Slash order decided once per file: any first part > 12 → DMY; any second part > 12 → MDY; both seen → each date parsed by whichever order is valid, and noted; neither → profile `dateOrder`, with a `date-order-assumed` entry. Unreadable → `statusDate: null` + `unreadable-date`. Dates after the As-of Date → `future-date` entry (still evaluated with Days Stuck 0).
- **Duplicates**: identical rows (after trimming/normalizing) → merged, `duplicate-row`. Same Application with different values → newest Status Date wins (undated loses to dated; ties → later line wins), `conflicting-rows` lists all lines and what was kept. Same Candidate on several jobs → kept separately, one `multiple-jobs` info entry.
- **Evaluation**: status not in profile → `unknown-status` outcome + entry, never Stuck, never dropped. Blank Status → `unknown-status` outcome too, but its entry is `missing-status` ("has no Status"), not `unknown-status`. Closed → `closed`. Open + no date → `undated`. Open + days > threshold → `stuck`. Else `on-track`. Days Stuck = whole days from Status Date to As-of Date (UTC date arithmetic).
- **Assignment**: Application with no Hiring Manager (after overrides) → Unassigned List + `missing-hiring-manager` entry.
- **Stale export**: newest Status Date more than 7 days before the As-of Date → `stale-export` entry (UI decides whether to show a banner; core only reports).
- **Accounting invariant**: every data line number appears in exactly one of: an Application's `sourceRows`, a `blank-row` entry, or the `missing-required-column` entry. And `sum(outcomes) === applications.length`. A test enforces this on every fixture.
- **Data Check wording**: messages and actions say "line" (a Line of the Export), never "row", and capitalise glossary terms (Application, Candidate, Status, Status Date, Hiring Manager). They don't repeat the entry's own `rows` (the UI shows them once): "2 lines were exact copies of each other.", not "(lines 5 and 47)". Line numbers that say more than `rows` stay, e.g. which line says what in `conflicting-rows`, "We kept 'Offer Sent' from line 7", or which lines of an `unknown-column` entry had extra values and which an unreadable score.
- **Email cap**: the draft names the 50 longest-waiting Stuck Applications (the Stuck List's order: Days Stuck desc, then name). If there are more, one line follows: "…and 2,527 more Stuck Applications: 912 Interview Scheduled, 688 Send Assessment, …", Statuses ordered by count, largest first (ties by name). Then "Check these: no date recorded" lists the Undated Applications, capped separately at 50 with the same kind of "…and N more Undated Applications: …" line. No "ask for the full list" sentence. Text, HTML and `.eml` agree. `StuckList` is unchanged: the cap is only in the draft; the page shows every Application.
- **Email wording**: subject "Stuck Candidates for Mike Torres — week of Mon 30 Nov 2026". The intro reads "This Candidate has been waiting too long for a next step (as of …)." or "These Candidates have …"; with only Undated Applications it reads "No Candidates are Stuck this week, but some have no date recorded (as of …)." Glossary terms are capitalised and nothing says "overdue". Statuses with equal counts in a "…and N more" line are ordered by name with a locale-independent comparison, so the draft is the same on every machine.
- **Email draft**: `eml` is a draft, not a sent message. It has `X-Unsent: 1` so Outlook opens it ready to edit and send, and it leaves out `Date` and `From`, which the mail client fills in (core cannot read the clock or know the sender). Apple Mail ignores `X-Unsent` and opens the file as a received message; the UI's **Copy email text** button is the fallback there, and the README says so.
- **Scale**: 10,000-row file parses and evaluates in under 2 seconds in Vitest on a laptop.

## Out of scope (first version)

Sending email, any server, editing the Customer Profile in the UI, reading from the Discovered API, multi-user sharing of settings.
