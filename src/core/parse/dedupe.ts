// Merges rows that belong to the same Application: exact copies and conflicting rows.
import type { Application, DataCheckEntry, IsoDate } from '../types';
import { displayDate } from './dates';
import { fold, joinList, lineList, plural, quoted } from './text';

/** One non-blank data row, normalized. */
export interface Row {
  line: number;
  id: string;
  candidateKey: string;
  candidateName: string;
  email: string | null;
  jobTitle: string;
  hiringManager: string | null;
  status: string;
  rawDate: string;
  statusDate: IsoDate | null;
  assessmentScore: number | null;
  extra: Record<string, string>;
}

/** Rows that are the same after trimming and normalizing. */
interface Variant {
  rows: Row[];
  lastLine: number;
}

export interface Merged {
  application: Application;
  /** The row whose values the Application carries. */
  kept: Row;
}

function signature(row: Row): string {
  return JSON.stringify([
    row.candidateKey,
    fold(row.candidateName),
    fold(row.jobTitle),
    fold(row.hiringManager ?? ''),
    fold(row.status),
    row.statusDate ?? fold(row.rawDate),
    row.assessmentScore,
    Object.entries(row.extra).map(([key, value]) => [key, fold(value)]),
  ]);
}

/** Newest Status Date wins; undated loses to dated; ties go to the later line. */
function beats(a: Variant, b: Variant): boolean {
  const da = a.rows[0].statusDate;
  const db = b.rows[0].statusDate;
  if (da !== db) {
    if (da === null) return false;
    if (db === null) return true;
    return da > db;
  }
  return a.lastLine > b.lastLine;
}

function describeVariant(v: Variant): string {
  const row = v.rows[0];
  const when = row.statusDate
    ? `on ${displayDate(row.statusDate)}`
    : row.rawDate.trim()
      ? `with a date we could not read (${quoted(row.rawDate.trim())})`
      : 'with no Status Date';
  const status = row.status ? quoted(row.status) : 'no Status';
  return `${lineList(v.rows.map((r) => r.line))} ${v.rows.length === 1 ? 'says' : 'say'} ${status} ${when}`;
}

function whyKept(winner: Variant, variants: Variant[]): string {
  const date = winner.rows[0].statusDate;
  if (date === null) return 'none of them has a readable Status Date, so we used the last one in the file';
  if (variants.some((v) => v !== winner && v.rows[0].statusDate === date)) {
    return 'it has the newest Status Date and comes last in the file';
  }
  return 'it has the newest Status Date';
}

/** Columns where a losing row has a value the kept row does not carry. */
function droppedColumns(row: Row, kept: Row): string[] {
  return Object.entries(row.extra)
    .filter(([key, value]) => value.trim() !== '' && fold(value) !== fold(kept.extra[key] ?? ''))
    .map(([key]) => key);
}

/** "The values in "Source" on line 2 were not kept." for each losing row with values the kept row lacks. */
function droppedSentence(dropped: { line: number; columns: string[] }[]): string {
  if (dropped.length === 0) return '';
  const columns = [...new Set(dropped.flatMap((d) => d.columns))];
  return (
    ` The ${columns.length === 1 ? 'value' : 'values'} in ${joinList(columns.map(quoted), columns.length)} on ` +
    `${lineList(dropped.map((d) => d.line))} ${dropped.length === 1 && columns.length === 1 ? 'was' : 'were'} not kept.`
  );
}

export function mergeRows(rows: Row[]): { merged: Merged[]; dataCheck: DataCheckEntry[]; droppedExtraLines: number[] } {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const group = groups.get(row.id);
    if (group) group.push(row);
    else groups.set(row.id, [row]);
  }

  const merged: Merged[] = [];
  const duplicates: DataCheckEntry[] = [];
  const conflicts: DataCheckEntry[] = [];
  const droppedExtraLines: number[] = [];

  for (const group of groups.values()) {
    const bySignature = new Map<string, Variant>();
    for (const row of group) {
      const sig = signature(row);
      const variant = bySignature.get(sig);
      if (variant) {
        variant.rows.push(row);
        variant.lastLine = row.line;
      } else {
        bySignature.set(sig, { rows: [row], lastLine: row.line });
      }
    }
    const variants = [...bySignature.values()];

    for (const v of variants) {
      if (v.rows.length < 2) continue;
      const lines = v.rows.map((r) => r.line);
      duplicates.push({
        kind: 'duplicate-row',
        message: `${v.rows.length} rows were exact copies of each other (${lineList(lines)}).`,
        action: 'We kept one.',
        rows: lines,
      });
    }

    let winner = variants[0];
    for (const v of variants) if (beats(v, winner)) winner = v;
    const kept = winner.rows[0];
    const sourceRows = group.map((r) => r.line).sort((a, b) => a - b);

    if (variants.length > 1) {
      const dropped = variants
        .filter((v) => v !== winner)
        .flatMap((v) => v.rows)
        .map((row) => ({ line: row.line, columns: droppedColumns(row, kept) }))
        .filter((d) => d.columns.length > 0)
        .sort((a, b) => a.line - b.line);
      droppedExtraLines.push(...dropped.map((d) => d.line));
      const job = kept.jobTitle ? ` (${kept.jobTitle})` : '';
      conflicts.push({
        kind: 'conflicting-rows',
        message:
          `${kept.candidateName || 'A candidate with no name'}${job} appears on ${plural(sourceRows.length, 'line')} ` +
          `with different details: ${joinList(variants.map(describeVariant), variants.length)}.`,
        action: `We kept ${kept.status ? quoted(kept.status) : 'the row'} from ${lineList([winner.lastLine])} because ${whyKept(winner, variants)}.${droppedSentence(dropped)}`,
        rows: sourceRows,
      });
    }

    merged.push({
      kept,
      application: {
        id: kept.id,
        candidateKey: kept.candidateKey,
        candidateName: kept.candidateName,
        email: kept.email,
        jobTitle: kept.jobTitle,
        hiringManager: kept.hiringManager,
        status: kept.status,
        statusDate: kept.statusDate,
        assessmentScore: kept.assessmentScore,
        sourceRows,
        extra: kept.extra,
      },
    });
  }

  merged.sort((a, b) => a.application.sourceRows[0] - b.application.sourceRows[0]);
  return { merged, dataCheck: [...duplicates, ...conflicts], droppedExtraLines: droppedExtraLines.sort((a, b) => a - b) };
}
