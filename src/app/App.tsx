import { useMemo, useState } from 'react';
import { defaultProfile, evaluate, parseExport, type CustomerProfile, type IsoDate, type ParseResult } from '../core';
import AsOfBar, { type AsOfChoice } from './AsOfBar';
import DataCheckPanel from './DataCheckPanel';
import DropZone from './DropZone';
import ManagerCard from './ManagerCard';
import RulesInUse from './RulesInUse';
import SummaryBar from './SummaryBar';
import UnassignedCard from './UnassignedCard';
import { todayOnThisComputer } from './dates';
import { JOB_MANAGER_OVERRIDES_KEY, MANAGER_EMAILS_KEY, normalizeKey, useStoredRecord } from './storage';

interface Props {
  profile?: CustomerProfile;
  /** Where "today" comes from; tests pass a fixed date. */
  today?: () => IsoDate;
}

type Loaded = { fileName: string; parsed: ParseResult };
type FileProblem = { message: string; action?: string };

const FILE_LEVEL_KINDS = new Set(['empty-file', 'missing-required-column']);

function wrongTypeProblem(file: File): FileProblem | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || file.type === 'text/csv') return null;
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
  const excel = ext === '.xlsx' || ext === '.xls';
  return {
    message: excel
      ? `"${file.name}" is an Excel file. This page needs the CSV version of the export.`
      : `"${file.name}" isn't a CSV file. This page only reads the CSV export from Discovered.`,
    action: excel
      ? 'In Excel, use File › Save As › CSV, or download the export from Discovered as CSV, then drop that file here.'
      : 'Download the export from Discovered as a CSV file (it ends in .csv) and drop that file here.',
  };
}

export default function App({ profile = defaultProfile, today = todayOnThisComputer }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const [choice, setChoice] = useState<AsOfChoice>({ kind: 'newest' });
  const [overrides, updateOverrides] = useStoredRecord(JOB_MANAGER_OVERRIDES_KEY);
  const [emails, updateEmails] = useStoredRecord(MANAGER_EMAILS_KEY);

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
    // Parsed once per file; changing the As-of Date or assigning a job only re-runs evaluate.
    const parsed = parseExport(text, profile);
    const fileLevel = parsed.applications.length === 0 ? parsed.dataCheck.find((e) => FILE_LEVEL_KINDS.has(e.kind)) : undefined;
    setProblem(fileLevel ? { message: fileLevel.message, action: fileLevel.action } : null);
    setLoaded(fileLevel ? null : { fileName: file.name, parsed });
    setChoice({ kind: 'newest' });
  };

  const parsed = loaded?.parsed ?? null;
  const asOfDate: IsoDate =
    choice.kind === 'picked' ? choice.date : choice.kind === 'newest' && parsed?.newestStatusDate ? parsed.newestStatusDate : today();

  const report = useMemo(
    () => (parsed ? evaluate(parsed, profile, { asOfDate, jobManagerOverrides: overrides }) : null),
    [parsed, profile, asOfDate, overrides],
  );

  const knownManagers = useMemo(() => {
    const names = new Map<string, string>();
    for (const app of parsed?.applications ?? []) {
      if (app.hiringManager) names.set(normalizeKey(app.hiringManager), app.hiringManager);
    }
    for (const manager of Object.values(overrides)) names.set(normalizeKey(manager), manager);
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [parsed, overrides]);

  const assign = (jobTitle: string, manager: string) =>
    updateOverrides((current) => {
      const next = Object.fromEntries(Object.entries(current).filter(([job]) => normalizeKey(job) !== normalizeKey(jobTitle)));
      return { ...next, [jobTitle]: manager };
    });
  const unassign = (jobTitle: string) =>
    updateOverrides((current) => Object.fromEntries(Object.entries(current).filter(([job]) => job !== jobTitle)));

  const stale = report?.dataCheck.find((e) => e.kind === 'stale-export');
  const hasUnassigned = report && (report.unassigned.items.length > 0 || report.unassigned.undated.length > 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 font-sans md:px-8">
        <header>
          <h1 className="text-3xl font-bold text-slate-900">Stuck Candidates</h1>
          <p className="mt-1 text-lg text-slate-700">
            Drop in this week's Discovered export to get one email draft per Hiring Manager listing the candidates who
            are waiting too long.
          </p>
          <p className="mt-1 font-medium text-emerald-800">Your file never leaves this computer.</p>
        </header>

        <DropZone fileName={loaded?.fileName ?? null} problem={problem} onFile={onFile} />

        {report && parsed && (
          <>
            <AsOfBar
              asOfDate={asOfDate}
              choice={choice}
              newestStatusDate={parsed.newestStatusDate}
              staleMessage={stale ? stale.message : null}
              onChange={setChoice}
            />
            <SummaryBar report={report} />

            <section aria-label="Stuck Lists" className="space-y-4">
              <h2 className="text-2xl font-semibold text-slate-900">Stuck Lists</h2>
              {report.stuckLists.length === 0 ? (
                <p className="text-slate-700">No Hiring Manager has anyone stuck as of this date.</p>
              ) : (
                report.stuckLists.map((list) => (
                  <ManagerCard
                    key={normalizeKey(list.hiringManager)}
                    list={list}
                    asOfDate={asOfDate}
                    email={emails[normalizeKey(list.hiringManager)] ?? ''}
                    onEmailChange={(email) =>
                      updateEmails((current) => ({ ...current, [normalizeKey(list.hiringManager)]: email }))
                    }
                  />
                ))
              )}
            </section>

            {(hasUnassigned || Object.keys(overrides).length > 0) && (
              <UnassignedCard
                items={report.unassigned.items}
                undated={report.unassigned.undated}
                knownManagers={knownManagers}
                overrides={overrides}
                onAssign={assign}
                onUnassign={unassign}
              />
            )}

            <DataCheckPanel entries={report.dataCheck} />
          </>
        )}

        <RulesInUse profile={profile} />
      </main>
    </div>
  );
}
