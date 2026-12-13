import { useMemo, useState } from 'react';
import {
  defaultProfile,
  evaluate,
  parseExport,
  type CustomerProfile,
  type IsoDate,
  type ParseResult,
  type Report,
} from '../core';
import sampleExport from '../../docs/samples/sample_export.csv?raw';
import { resolveAsOf, type AsOfChoice } from './asOf';
import AsOfPopover from './AsOfPopover';
import DataCheckPage, { groupByKind } from './DataCheckPage';
import { todayOnThisComputer } from './dates';
import { count, lineRanges, plural } from './format';
import Header from './Header';
import ManagerPage from './ManagerPage';
import RulesPage from './RulesPage';
import Sidebar, { type ManagerEntry } from './Sidebar';
import StartScreen, { type FileProblem } from './StartScreen';
import { JOB_MANAGER_OVERRIDES_KEY, MANAGER_EMAILS_KEY, normalizeKey, useStoredRecord } from './storage';
import UnassignedPage from './UnassignedPage';
import type { View } from './view';

interface Props {
  profile?: CustomerProfile;
  /** Where "today" comes from; tests pass a fixed date. */
  today?: () => IsoDate;
}

type Loaded = { fileName: string; parsed: ParseResult };

const SAMPLE_FILE_NAME = 'sample_export.csv';

function wrongTypeProblem(file: File): FileProblem | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || file.type === 'text/csv') return null;
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
  const excel = ext === '.xlsx' || ext === '.xls';
  return {
    message: excel
      ? `"${file.name}" is an Excel file. This page needs the CSV version of the Export.`
      : `"${file.name}" isn't a CSV file. This page only reads the CSV Export from Discovered.`,
    action: excel
      ? 'In Excel, use File › Save As › CSV, or download the Export from Discovered as CSV, then drop that file here.'
      : 'Download the Export from Discovered as a CSV file (it ends in .csv) and drop that file here.',
  };
}

/** The file can't be used at all: it's empty or misses a required column. Null when it has Applications. */
function fileLevelProblem(parsed: ParseResult): FileProblem | null {
  if (parsed.applications.length > 0) return null;
  const entry = parsed.dataCheck.find((e) => e.kind === 'empty-file' || e.kind === 'missing-required-column');
  if (!entry) return null;
  const lines =
    entry.kind === 'missing-required-column' && entry.rows.length > 0
      ? `All ${plural(entry.rows.length, 'line')} skipped (${lineRanges(entry.rows)}).`
      : undefined;
  return { message: entry.message, action: entry.action, lines };
}

/** The page to show first: the first Hiring Manager, else the Unassigned List, else the Data Check. */
function firstView(report: Report): View {
  if (report.stuckLists[0]) return { kind: 'manager', key: normalizeKey(report.stuckLists[0].hiringManager) };
  const { items, undated, conflicting } = report.unassigned;
  if (items.length + undated.length + conflicting.length > 0) return { kind: 'unassigned' };
  return { kind: 'data-check' };
}

export default function App({ profile = defaultProfile, today = todayOnThisComputer }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const [choice, setChoice] = useState<AsOfChoice>({ kind: 'newest' });
  // Read once per file and whenever "Today" is chosen, not on every render.
  const [todayDate, setTodayDate] = useState<IsoDate>(today);
  const [view, setView] = useState<View | null>(null);
  // Managers whose draft was downloaded or copied. In memory only; a new file starts empty.
  const [drafted, setDrafted] = useState<ReadonlySet<string>>(new Set());
  const [overrides, updateOverrides] = useStoredRecord(JOB_MANAGER_OVERRIDES_KEY);
  const [emails, updateEmails] = useStoredRecord(MANAGER_EMAILS_KEY);

  const load = (fileName: string, text: string) => {
    // Parsed once per file; changing the As-of Date or assigning a job only re-runs evaluate.
    const parsed = parseExport(text, profile);
    const fileProblem = fileLevelProblem(parsed);
    setProblem(fileProblem);
    setLoaded(fileProblem ? null : { fileName, parsed });
    setChoice({ kind: 'newest' });
    setTodayDate(today());
    setView(null);
    setDrafted(new Set());
  };

  const onFile = async (file: File) => {
    const wrongType = wrongTypeProblem(file);
    if (wrongType) {
      setLoaded(null);
      setProblem(wrongType);
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setLoaded(null);
      setProblem({ message: `We couldn't open "${file.name}".`, action: 'Try saving the file again and dropping it in.' });
      return;
    }
    load(file.name, text);
  };

  const onChooseAsOf = (next: AsOfChoice) => {
    if (next.kind === 'today') setTodayDate(today());
    setChoice(next);
  };

  const parsed = loaded?.parsed ?? null;
  const asOf = resolveAsOf(choice, parsed?.newestStatusDate ?? null, todayDate);

  const report = useMemo(
    () => (parsed ? evaluate(parsed, profile, { asOfDate: asOf.date, jobManagerOverrides: overrides }) : null),
    [parsed, profile, asOf.date, overrides],
  );

  const knownManagers = useMemo(() => {
    const names = new Map<string, string>();
    for (const app of parsed?.applications ?? []) {
      if (app.hiringManager) names.set(normalizeKey(app.hiringManager), app.hiringManager);
      // A Conflicting Application's older lines may name someone its newest line doesn't.
      for (const line of app.conflictingLines ?? []) {
        if (line.hiringManager && !names.has(normalizeKey(line.hiringManager))) names.set(normalizeKey(line.hiringManager), line.hiringManager);
      }
    }
    for (const manager of Object.values(overrides)) names.set(normalizeKey(manager), manager);
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [parsed, overrides]);

  if (!loaded || !report) {
    return <StartScreen problem={problem} onFile={onFile} onSample={() => load(SAMPLE_FILE_NAME, sampleExport)} />;
  }

  const assign = (jobTitle: string, manager: string) =>
    updateOverrides((current) => {
      const next = Object.fromEntries(Object.entries(current).filter(([job]) => normalizeKey(job) !== normalizeKey(jobTitle)));
      return { ...next, [jobTitle]: manager };
    });
  const unassign = (jobTitle: string) =>
    updateOverrides((current) => Object.fromEntries(Object.entries(current).filter(([job]) => job !== jobTitle)));

  const managers: ManagerEntry[] = report.stuckLists.map((list) => {
    const key = normalizeKey(list.hiringManager);
    return {
      key,
      name: list.hiringManager,
      applications: list.items.length + list.undated.length + list.conflicting.length,
      hasEmail: (emails[key] ?? '').trim() !== '',
      drafted: drafted.has(key),
    };
  });
  // A chosen manager can drop off the list (e.g. a new As-of Date); then show the first page again.
  const current: View =
    view && (view.kind !== 'manager' || managers.some((m) => m.key === view.key)) ? view : firstView(report);
  const list = current.kind === 'manager' ? report.stuckLists.find((l) => normalizeKey(l.hiringManager) === current.key) : undefined;

  // A Conflicting Application whose lines name two Hiring Managers is on both lists: count it once.
  const waiting = new Set(
    report.stuckLists.flatMap((l) => [...l.items, ...l.undated, ...l.conflicting].map((i) => i.application.id)),
  ).size;
  const unassigned = report.unassigned.items.length + report.unassigned.undated.length + report.unassigned.conflicting.length;
  const applications = Object.values(report.outcomes).reduce((a, b) => a + b, 0);
  const outOfDate = report.dataCheck.find((e) => e.kind === 'stale-export');

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <Header
        fileName={loaded.fileName}
        onChangeFile={() => {
          setLoaded(null);
          setProblem(null);
        }}
        asOf={
          <AsOfPopover
            asOf={asOf}
            choice={choice}
            newestStatusDate={loaded.parsed.newestStatusDate}
            today={todayDate}
            onChange={onChooseAsOf}
          />
        }
        banner={outOfDate ? outOfDate.message : null}
      />

      <div className="md:flex">
        <Sidebar
          managers={managers}
          unassigned={unassigned}
          dataCheckKinds={groupByKind(report.dataCheck).length}
          view={current}
          onSelect={setView}
        />

        <main className="min-w-0 flex-1 px-4 py-6 md:px-6 md:py-8 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-8">
            <div>
              <p className="text-xl font-semibold tracking-tight text-slate-900 md:text-2xl">
                {waiting === 0
                  ? 'No Applications are waiting on a Hiring Manager.'
                  : `${plural(waiting, 'Application')} ${waiting === 1 ? 'is' : 'are'} waiting on ${plural(managers.length, 'Hiring Manager')}.`}
                {unassigned > 0 && ` ${count(unassigned)} more ${unassigned === 1 ? 'has' : 'have'} no Hiring Manager.`}
              </p>
              <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                {(
                  [
                    ['lines read', report.dataRowCount],
                    ['Applications', applications],
                    ['Stuck', report.outcomes.stuck],
                    ['no date recorded', report.outcomes.undated],
                    ...(report.outcomes.conflicting > 0 ? [['to check: lines disagree', report.outcomes.conflicting] as const] : []),
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex flex-row-reverse gap-1">
                    <dt>{label}</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{count(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {list && (
              <ManagerPage
                key={current.kind === 'manager' ? current.key : ''}
                list={list}
                asOfDate={asOf.date}
                email={emails[normalizeKey(list.hiringManager)] ?? ''}
                onEmailChange={(email) => updateEmails((all) => ({ ...all, [normalizeKey(list.hiringManager)]: email }))}
                onDrafted={() => setDrafted((all) => new Set(all).add(normalizeKey(list.hiringManager)))}
              />
            )}
            {current.kind === 'unassigned' && (
              <UnassignedPage
                items={report.unassigned.items}
                undated={report.unassigned.undated}
                conflicting={report.unassigned.conflicting}
                knownManagers={knownManagers}
                overrides={overrides}
                onAssign={assign}
                onUnassign={unassign}
              />
            )}
            {current.kind === 'data-check' && <DataCheckPage entries={report.dataCheck} />}
            {current.kind === 'rules' && <RulesPage profile={profile} />}
          </div>
        </main>
      </div>
    </div>
  );
}
