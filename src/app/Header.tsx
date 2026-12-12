import type { ReactNode } from 'react';
import { secondaryButton } from './buttons';
import Mark from './Mark';

interface Props {
  fileName: string;
  onChangeFile: () => void;
  /** The As-of Date chip. */
  asOf: ReactNode;
  /** The stale-export message, shown as a thin banner under the header. */
  banner: string | null;
}

export default function Header({ fileName, onChangeFile, asOf, banner }: Props) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <Mark />
          <div>
            <h1 className="text-base font-semibold leading-tight text-slate-900">Stuck Candidates</h1>
            <p className="text-xs text-slate-500">Weekly follow-ups from your Discovered Export</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex max-w-[16rem] items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">
            <span aria-hidden="true">📄</span>
            <span className="truncate" title={fileName}>
              <span className="sr-only">File: </span>
              {fileName}
            </span>
          </span>
          <button type="button" className={`${secondaryButton} py-1.5`} onClick={onChangeFile}>
            Change file
          </button>
          {asOf}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">
            <span aria-hidden="true">🔒</span> Stays on this computer
          </span>
        </div>
      </div>
      {banner && (
        <p role="status" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950 md:px-6">
          <span aria-hidden="true">⚠ </span>
          {banner}
        </p>
      )}
    </header>
  );
}
