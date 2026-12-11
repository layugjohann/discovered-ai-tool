import { useId } from 'react';
import type { IsoDate } from '../core';
import { formatDate, isIsoDate } from './dates';

export type AsOfChoice = { kind: 'newest' } | { kind: 'today' } | { kind: 'picked'; date: IsoDate };

interface Props {
  asOfDate: IsoDate;
  choice: AsOfChoice;
  newestStatusDate: IsoDate | null;
  staleMessage: string | null;
  onChange: (choice: AsOfChoice) => void;
}

const linkButton =
  'rounded px-1 text-sky-800 underline underline-offset-2 hover:text-sky-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400';

export default function AsOfBar({ asOfDate, choice, newestStatusDate, staleMessage, onChange }: Props) {
  const pickId = useId();
  const usingNewest = choice.kind === 'newest' && newestStatusDate !== null;
  const why = usingNewest
    ? 'newest date in your file'
    : choice.kind === 'picked'
      ? 'the date you picked'
      : newestStatusDate === null && choice.kind === 'newest'
        ? 'today, because your file has no dates'
        : 'today';

  const canUseNewest = newestStatusDate !== null && choice.kind !== 'newest';
  // With no dates in the file, "newest" already falls back to today.
  const canUseToday = choice.kind !== 'today' && !(choice.kind === 'newest' && newestStatusDate === null);

  return (
    <section aria-label="As-of Date" className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-slate-800">
        <p>
          Counting days up to <strong>{formatDate(asOfDate)}</strong> ({why})
        </p>
        {canUseNewest && (
          <>
            <Dot />
            <button type="button" className={linkButton} onClick={() => onChange({ kind: 'newest' })}>
              Use newest date in file instead
            </button>
          </>
        )}
        {canUseToday && (
          <>
            <Dot />
            <button type="button" className={linkButton} onClick={() => onChange({ kind: 'today' })}>
              Use today instead
            </button>
          </>
        )}
        <Dot />
        <label htmlFor={pickId} className="text-slate-700">
          Pick a date
        </label>
        <input
          id={pickId}
          type="date"
          value={asOfDate}
          onChange={(e) => {
            if (isIsoDate(e.target.value)) onChange({ kind: 'picked', date: e.target.value });
          }}
          className="rounded border border-slate-300 px-2 py-1 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        />
      </div>
      {staleMessage && (
        <p role="status" className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
          {staleMessage}
        </p>
      )}
    </section>
  );
}

function Dot() {
  return (
    <span aria-hidden="true" className="text-slate-400">
      ·
    </span>
  );
}
