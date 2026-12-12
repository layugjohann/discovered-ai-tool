import { useId, useState } from 'react';
import type { DataCheckEntry, DataCheckKind } from '../core';
import { focusRing, linkButton } from './buttons';
import { count, lineRanges } from './format';

/** Group headings. Each says what the entries are about; none says "row". */
export const KIND_TITLES: Record<DataCheckKind, string> = {
  'empty-file': 'Empty file',
  'missing-required-column': 'Missing columns',
  'unknown-column': "Columns we didn't recognise",
  'blank-row': 'Empty lines',
  'duplicate-row': 'Repeated lines',
  'conflicting-rows': 'Lines that disagree',
  'multiple-jobs': 'Candidates on more than one job',
  'missing-hiring-manager': 'No Hiring Manager',
  'missing-status': 'No Status',
  'missing-status-date': 'No Status Date',
  'unreadable-date': "Dates we couldn't read",
  'date-order-assumed': 'Day and month order',
  'future-date': 'Dates after the As-of Date',
  'unknown-status': "Statuses we don't know",
  'missing-email': 'No email address',
  'stale-export': 'Export may be out of date',
};

/** Entries shown when a group opens, and added by each "Show more". */
const ENTRIES_PAGE = 20;
/** Runs of lines named in a group's heading before it ends in "…". */
const HEADING_RUNS = 6;

export interface DataCheckGroup {
  kind: DataCheckKind;
  entries: DataCheckEntry[];
}

/** Entries grouped by kind, in the order each kind first appears. */
export function groupByKind(entries: DataCheckEntry[]): DataCheckGroup[] {
  const groups = new Map<DataCheckKind, DataCheckEntry[]>();
  for (const entry of entries) groups.set(entry.kind, [...(groups.get(entry.kind) ?? []), entry]);
  return [...groups].map(([kind, list]) => ({ kind, entries: list }));
}

/** The Data Check: a one-line tally, then one collapsible group per kind. */
export default function DataCheckPage({ entries }: { entries: DataCheckEntry[] }) {
  const groups = groupByKind(entries);
  return (
    <section aria-label="Data Check" className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Data Check</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Every line of your file is either on a list, counted as not Stuck, or explained here, with what we did about it.
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-slate-700">No problems found.</p>
      ) : (
        <>
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
            {groups.map((g, i) => (
              <span key={g.kind} className="whitespace-nowrap">
                {i > 0 && (
                  <span aria-hidden="true" className="px-2 text-slate-300">
                    ·
                  </span>
                )}
                {KIND_TITLES[g.kind]} <strong className="font-semibold text-slate-900">{count(g.entries.length)}</strong>
                {i < groups.length - 1 && <span className="sr-only">,</span>}
              </span>
            ))}
          </p>
          <div className="space-y-3">
            {groups.map((g) => (
              <KindGroup key={g.kind} group={g} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function KindGroup({ group }: { group: DataCheckGroup }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(ENTRIES_PAGE);
  const bodyId = useId();
  const title = KIND_TITLES[group.kind];
  const lines = group.entries.flatMap((e) => e.rows);
  const visible = group.entries.slice(0, shown);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className={`flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-slate-50 ${focusRing}`}
        >
          <span aria-hidden="true" className={`inline-block w-3 text-slate-400 transition-transform ${open ? 'rotate-90' : ''}`}>
            ›
          </span>
          <span className="font-semibold text-slate-900">{title}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-700">
            {count(group.entries.length)}
          </span>
          {lines.length > 0 && <span className="text-sm text-slate-500">{lineRanges(lines, HEADING_RUNS)}</span>}
        </button>
      </h3>
      {open && (
        <div id={bodyId} className="border-t border-slate-100">
          <ul className="divide-y divide-slate-100">
            {visible.map((entry, i) => (
              <li key={i} className="px-4 py-3 pl-10">
                <p className="text-slate-900">{entry.message}</p>
                <p className="mt-0.5 text-sm text-slate-700">What we did: {entry.action}</p>
                {entry.rows.length > 0 && (
                  <p className="mt-0.5 max-h-24 overflow-y-auto text-sm text-slate-500">
                    {capitalise(lineRanges(entry.rows))}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {group.entries.length > visible.length && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-4 py-2.5 pl-10 text-sm">
              <p className="text-slate-600">
                Showing {count(visible.length)} of {count(group.entries.length)}.
              </p>
              <button type="button" className={linkButton} onClick={() => setShown((s) => s + ENTRIES_PAGE)}>
                Show more
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
