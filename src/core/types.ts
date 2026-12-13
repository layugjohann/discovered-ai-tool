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
