import { useId } from 'react';
import { secondaryButton } from './buttons';
import DropZone from './DropZone';
import Mark from './Mark';

export interface FileProblem {
  message: string;
  action?: string;
  /** e.g. "All 46 lines skipped (lines 2–47)." */
  lines?: string;
}

interface Props {
  problem: FileProblem | null;
  onFile: (file: File) => void;
  onSample: () => void;
}

/** What the Office Manager sees before a file is loaded, and when a file can't be used. */
export default function StartScreen({ problem, onFile, onSample }: Props) {
  const problemId = useId();
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto flex max-w-3xl flex-col px-6 py-12 md:py-20">
        <div className="flex items-center gap-3">
          <Mark size="lg" />
          <h1 className="text-2xl font-semibold tracking-tight">Stuck Candidates</h1>
        </div>
        <p className="mt-8 text-3xl font-semibold leading-tight tracking-tight text-slate-900 md:text-4xl">
          One email per Hiring Manager, listing the Candidates who are waiting too long.
        </p>
        <p className="mt-4 text-lg text-slate-600">
          Drop in this week's Discovered Export. You get each Hiring Manager's Stuck List with the reason, Days Stuck and
          Next Action, ready to send, plus a Data Check of anything odd in the file.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 font-medium text-emerald-800">
          <span aria-hidden="true">🔒</span> Your file never leaves this computer.
        </p>

        <section aria-label="Choose your Export" className="mt-8">
          <DropZone describedBy={problem ? problemId : undefined} onFile={onFile} />
          {problem && (
            <div id={problemId} role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950">
              <p className="font-medium">{problem.message}</p>
              {problem.lines && <p className="mt-1 text-sm">{problem.lines}</p>}
              {problem.action && <p className="mt-1 text-sm">{problem.action}</p>}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" className={secondaryButton} onClick={onSample}>
              Try it with the sample file
            </button>
            <span className="text-sm text-slate-500">A made-up Export that comes with this page.</span>
          </div>
        </section>
      </main>
    </div>
  );
}
