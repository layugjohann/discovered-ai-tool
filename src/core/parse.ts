import Papa from 'papaparse';
import { displayName, fieldLabel, mapColumns, surplusKeys, type ColumnMap } from './parse/columns';
import { decideSlashOrder, isAmbiguousSlashDate, readDate } from './parse/dates';
import { mergeRows, type Row } from './parse/dedupe';
import { fold, joinList, lineList, plural, quoted, sameLines, tidy } from './parse/text';
import type { ColumnKey, CustomerProfile, DataCheckEntry, IsoDate, ParseResult } from './types';

/** One CSV record with the line it starts on (1-based, header = 1). */
interface Record_ {
  line: number;
  cells: string[];
}

/**
 * Splits the text into records. Line endings are normalized to "\n" first, so the line a record
 * starts on is the previous record's line plus the line breaks inside its (quoted) cells.
 */
function readRecords(csvText: string): Record_[] {
  let text = csvText.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  if (text.endsWith('\n')) text = text.slice(0, -1);
  const { data, errors } = splitRecords(text);
  // An unclosed quote (e.g. a name written as `"Bo" Li`) makes one record swallow every line after it.
  // From that record on, read each line on its own so no Application disappears into a single cell.
  const unclosedAt = errors.find((e) => e.code === 'MissingQuotes')?.row;
  const intact = unclosedAt === undefined ? data : data.slice(0, unclosedAt);
  let line = 1;
  const records = intact.map((cells) => {
    const record = { line, cells };
    line += 1 + cells.reduce((n, cell) => n + (cell.match(/\n/g)?.length ?? 0), 0);
    return record;
  });
  if (unclosedAt !== undefined) {
    for (const physical of text.split('\n').slice(line - 1)) {
      const one = splitRecords(physical);
      const cells = one.errors.some((e) => e.type === 'Quotes') ? physical.split(',') : (one.data[0] ?? ['']);
      records.push({ line: line++, cells });
    }
  }
  return records;
}

function splitRecords(text: string) {
  return Papa.parse<string[]>(text, { delimiter: ',', newline: '\n', quoteChar: '"', skipEmptyLines: false });
}

const isBlank = (cells: string[]) => cells.every((cell) => cell.trim() === '');

function result(dataCheck: DataCheckEntry[], dataRowCount: number, unknownColumns: string[] = []): ParseResult {
  return { applications: [], dataCheck, dataRowCount, unknownColumns, newestStatusDate: null };
}

function readScore(raw: string): number | null {
  const text = raw.trim().replace(/%$/, '').trim();
  if (text === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

interface ColumnFindings {
  /** Lines with values beyond the last heading. */
  surplusLines: number[];
  /** Lines whose extra values were not kept because another line for the same Application won. */
  droppedExtraLines: number[];
  /** Assessment Scores that are not blank but not a number. */
  unreadableScores: { line: number; raw: string }[];
}

/**
 * One entry covers every value we keep or set aside without using it: unknown columns, columns set
 * aside in a clash, values beyond the last heading, and Assessment Scores we can't read.
 * Unreadable scores go here because there is no Data Check kind for them, and this is the entry
 * that already means "values in the file that don't decide anything".
 */
function columnEntries(columns: ColumnMap, profile: CustomerProfile, found: ColumnFindings): DataCheckEntry[] {
  const { surplusLines, droppedExtraLines, unreadableScores } = found;
  const messages: string[] = [];
  const actions: string[] = [];
  if (columns.unknown.length > 0) {
    messages.push(
      `The file has ${plural(columns.unknown.length, 'column')} we don't use: ${joinList(columns.unknown.map(quoted), columns.unknown.length)}.`,
    );
  }
  for (const clash of columns.clashes) {
    messages.push(
      `More than one column could be the ${fieldLabel(profile, clash.field)}: ` +
        `${joinList([clash.used, ...clash.others].map(quoted))}.`,
    );
    actions.push(`We used ${quoted(clash.used)} rather than ${joinList(clash.others.map(quoted), clash.others.length, 'or')}.`);
  }
  const rows = [...new Set([...surplusLines, ...unreadableScores.map((s) => s.line)])].sort((a, b) => a - b);
  // The entry's rows are shown once by the UI; name lines here only when they say which line is which.
  // Several unreadable scores always name their lines: each line goes with its own value.
  const scoreLines = unreadableScores.map((s) => s.line);
  const nameLines = (lines: number[], pairedWithValues = false) =>
    (pairedWithValues && lines.length > 1) || !sameLines(lines, rows);
  if (surplusLines.length > 0) {
    const where = nameLines(surplusLines) ? ` (${lineList(surplusLines)})` : '';
    messages.push(
      `${plural(surplusLines.length, 'line has', 'lines have')} more values than the file has column names${where}.`,
    );
  }
  if (messages.length > 0) {
    const except = droppedExtraLines.length
      ? `, except ${nameLines(droppedExtraLines) ? `on ${lineList(droppedExtraLines)}, ` : ''}where another line for the same Application was kept instead (see the note on conflicting lines),`
      : '';
    actions.push(`We kept these values with the Applications they belong to${except} but did not use them to decide anything.`);
  }
  if (unreadableScores.length > 0) {
    const label = fieldLabel(profile, 'assessmentScore');
    const showLines = nameLines(scoreLines, true);
    messages.push(
      `We couldn't read ${unreadableScores.length === 1 ? `the ${label}` : `${unreadableScores.length} ${label}s`}: ` +
        `${joinList(unreadableScores.map((s) => (showLines ? `${quoted(s.raw)} (${lineList([s.line])})` : quoted(s.raw))))}.`,
    );
    actions.push(
      `We left ${unreadableScores.length === 1 ? 'that score' : 'those scores'} blank. The ${label} does not affect whether an Application is Stuck.`,
    );
  }
  return messages.length ? [{ kind: 'unknown-column', message: messages.join(' '), action: actions.join(' '), rows }] : [];
}

export function parseExport(csvText: string, profile: CustomerProfile): ParseResult {
  if (csvText.replace(/^﻿/, '').trim() === '') {
    return result([emptyFile('The file is empty.')], 0);
  }

  const [headerRecord, ...dataRecords] = readRecords(csvText);
  const header = headerRecord.cells;
  const dataRowCount = dataRecords.length;
  const columns = mapColumns(header, profile);

  const blankLines = dataRecords.filter((r) => isBlank(r.cells)).map((r) => r.line);
  const blankEntry: DataCheckEntry[] = blankLines.length
    ? [
        {
          kind: 'blank-row',
          message: `${plural(blankLines.length, 'line was', 'lines were')} empty.`,
          action: blankLines.length === 1 ? 'We skipped it.' : 'We skipped them.',
          rows: blankLines,
        },
      ]
    : [];

  const records = dataRecords.filter((r) => !isBlank(r.cells));
  if (records.length === 0) {
    return result([emptyFile('The file has column names but no Applications.'), ...blankEntry], dataRowCount);
  }

  if (columns.missingRequired.length > 0) {
    const names = columns.missingRequired.map((f) => quoted(fieldLabel(profile, f)));
    return result(
      [
        {
          kind: 'missing-required-column',
          message:
            `The file has no ${joinList(names, names.length, 'or')} column, ` +
            `so we can't tell which Applications are Stuck. The columns we found were: ${joinList(header.map((_, i) => quoted(displayName(header, i))), header.length)}.`,
          action: `We did not read any of the ${plural(records.length, 'line')} in the file. Please check this is the right export.`,
          rows: records.map((r) => r.line),
        },
        ...blankEntry,
      ],
      dataRowCount,
    );
  }

  const cell = (cells: string[], field: ColumnKey) => {
    const index = columns.fields[field];
    return index === undefined ? '' : (cells[index] ?? '');
  };

  const reading = decideSlashOrder(
    records.map((r) => cell(r.cells, 'statusDate')),
    profile.dateOrder,
  );

  // Values beyond the last heading. Blank ones (e.g. a trailing comma) are ignored.
  const surplus = surplusKeys(header, columns.extras, records.reduce((n, r) => Math.max(n, r.cells.length), header.length));
  const surplusLines: number[] = [];
  const unreadableScores: ColumnFindings['unreadableScores'] = [];

  const rows: Row[] = records.map(({ line, cells }) => {
    const candidateName = tidy(cell(cells, 'candidateName'));
    const email = cell(cells, 'email').trim() || null;
    const jobTitle = tidy(cell(cells, 'jobTitle'));
    const candidateKey = email ? email.toLowerCase() : `name:${fold(candidateName)}`;
    const extra: Record<string, string> = {};
    for (const { key, index } of columns.extras) extra[key] = cells[index] ?? '';
    for (let i = header.length; i < cells.length; i++) {
      if (cells[i].trim() !== '') extra[surplus[i - header.length]] = cells[i];
    }
    if (cells.slice(header.length).some((c) => c.trim() !== '')) surplusLines.push(line);
    const rawDate = cell(cells, 'statusDate');
    const rawScore = cell(cells, 'assessmentScore');
    const assessmentScore = readScore(rawScore);
    if (assessmentScore === null && rawScore.trim() !== '') unreadableScores.push({ line, raw: tidy(rawScore) });
    return {
      line,
      id: `${candidateKey}|${fold(jobTitle)}`,
      candidateKey,
      candidateName,
      email,
      jobTitle,
      hiringManager: tidy(cell(cells, 'hiringManager')) || null,
      status: cell(cells, 'status').trim(),
      rawDate,
      statusDate: readDate(rawDate, reading),
      assessmentScore,
      extra,
    };
  });

  const { merged, dataCheck: mergeEntries, droppedExtraLines } = mergeRows(rows);
  const applications = merged.map((m) => m.application);

  // Slash dates the file could not settle.
  const ambiguousLines = rows.filter((r) => isAmbiguousSlashDate(r.rawDate)).map((r) => r.line);
  const dateOrderEntries: DataCheckEntry[] = [];
  const fallbackWords = profile.dateOrder === 'MDY' ? 'month first (like 11/5 = 5 November)' : 'day first (like 5/11 = 5 November)';
  if (reading.order === 'mixed') {
    dateOrderEntries.push({
      kind: 'date-order-assumed',
      message:
        'Some dates in this file are written month first and others day first. ' +
        (ambiguousLines.length
          ? `${ambiguousLines.length === 1 ? 'One date' : `${ambiguousLines.length} dates`} could be read either way.`
          : 'Each date could only be read one way.'),
      action:
        'We read each date in the order that makes sense' +
        (ambiguousLines.length ? `, and read the ones that could go either way ${fallbackWords}.` : '.'),
      rows: ambiguousLines,
    });
  } else if (reading.assumed && ambiguousLines.length > 0) {
    dateOrderEntries.push({
      kind: 'date-order-assumed',
      message: `Nothing in the file shows whether dates like ${quoted(rows.find((r) => isAmbiguousSlashDate(r.rawDate))!.rawDate.trim())} are written month first or day first.`,
      action: `We read them ${fallbackWords}, as your Customer Profile says.`,
      rows: ambiguousLines,
    });
  }

  // Candidates found by name because their email is blank.
  const noEmail = merged.filter((m) => m.application.email === null);
  const missingEmail: DataCheckEntry[] = noEmail.length
    ? [
        {
          kind: 'missing-email',
          message: `${plural(noEmail.length, 'Application has', 'Applications have')} no email address: ${joinList(
            [...new Set(noEmail.map((m) => m.application.candidateName || 'a Candidate with no name'))],
          )}.`,
          action: 'We matched their lines by name instead, so two different Candidates with the same name would be treated as one.',
          rows: noEmail.flatMap((m) => m.application.sourceRows).sort((a, b) => a - b),
        },
      ]
    : [];

  // Candidates with several Applications.
  const byCandidate = new Map<string, typeof applications>();
  for (const app of applications) {
    const list = byCandidate.get(app.candidateKey) ?? [];
    list.push(app);
    byCandidate.set(app.candidateKey, list);
  }
  const multi = [...byCandidate.values()].filter((list) => list.length > 1);
  const multipleJobs: DataCheckEntry[] = multi.length
    ? [
        {
          kind: 'multiple-jobs',
          message: `${plural(multi.length, 'Candidate has', 'Candidates have')} applied for more than one job: ${joinList(
            multi.map((list) => `${list[0].candidateName} (${joinList(list.map((a) => a.jobTitle || 'no job title'), list.length)})`),
          )}.`,
          action: 'We kept each job as its own Application, so they may appear on more than one list.',
          rows: multi.flatMap((list) => list.flatMap((a) => a.sourceRows)).sort((a, b) => a - b),
        },
      ]
    : [];

  // Applications with no usable Status Date.
  // A Conflicting Application's lines are described in its conflicting-rows entry instead.
  const judged = merged.filter((m) => m.application.conflictingLines === null);
  const blankDate = judged.filter((m) => m.kept.statusDate === null && m.kept.rawDate.trim() === '');
  const missingDate: DataCheckEntry[] = blankDate.length
    ? [
        {
          kind: 'missing-status-date',
          message: `${plural(blankDate.length, 'Application has', 'Applications have')} no Status Date: ${joinList(
            blankDate.map((m) => label(m.application)),
          )}.`,
          action: "We can't count their days, so they are listed separately as undated instead of being left out.",
          rows: blankDate.map((m) => m.kept.line),
        },
      ]
    : [];
  const unreadable: DataCheckEntry[] = judged
    .filter((m) => m.kept.statusDate === null && m.kept.rawDate.trim() !== '')
    .map((m) => ({
      kind: 'unreadable-date',
      message: `We couldn't read the Status Date ${quoted(m.kept.rawDate.trim())} for ${label(m.application)}.`,
      action: 'We treated it as having no Status Date, so it is listed separately as undated instead of being left out.',
      rows: [m.kept.line],
    }));

  const dates = applications.map((a) => a.statusDate).filter((d): d is IsoDate => d !== null);
  const newestStatusDate = dates.length ? dates.reduce((a, b) => (b > a ? b : a)) : null;

  return {
    applications,
    dataCheck: [
      ...columnEntries(columns, profile, { surplusLines, droppedExtraLines, unreadableScores }),
      ...dateOrderEntries,
      ...blankEntry,
      ...mergeEntries,
      ...multipleJobs,
      ...missingEmail,
      ...missingDate,
      ...unreadable,
    ],
    dataRowCount,
    // Columns set aside in a clash are treated as unknown columns too (Spec: Columns).
    unknownColumns: columns.extras.map((e) => displayName(header, e.index)),
    newestStatusDate,
  };
}

function label(app: { candidateName: string; jobTitle: string }): string {
  const name = app.candidateName || 'a Candidate with no name';
  return app.jobTitle ? `${name} (${app.jobTitle})` : name;
}

function emptyFile(message: string): DataCheckEntry {
  return { kind: 'empty-file', message, action: 'There is nothing to check. Please export again and drop in the new file.', rows: [] };
}
