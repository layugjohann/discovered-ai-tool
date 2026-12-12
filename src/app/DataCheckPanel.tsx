import type { DataCheckEntry, DataCheckKind } from '../core';

const KIND_TITLES: Record<DataCheckKind, string> = {
  'empty-file': 'Empty file',
  'missing-required-column': 'Missing columns',
  'unknown-column': "Columns we didn't recognise",
  'blank-row': 'Empty rows',
  'duplicate-row': 'Repeated rows',
  'conflicting-rows': 'Rows that disagree',
  'multiple-jobs': 'Candidates on more than one job',
  'missing-hiring-manager': 'No Hiring Manager',
  'missing-status': 'No Status',
  'missing-status-date': 'No Status Date',
  'unreadable-date': "Dates we couldn't read",
  'date-order-assumed': 'Day and month order',
  'future-date': 'Dates after the As-of Date',
  'unknown-status': "Statuses we don't know",
  'missing-email': 'No email address',
  'stale-export': 'Old export',
};

const MAX_LINES = 40;

function lines(rows: number[]): string {
  const label = rows.length === 1 ? 'Line' : 'Lines';
  if (rows.length <= MAX_LINES) return `${label} ${rows.join(', ')}`;
  return `${label} ${rows.slice(0, MAX_LINES).join(', ')} and ${rows.length - MAX_LINES} more`;
}

export default function DataCheckPanel({ entries }: { entries: DataCheckEntry[] }) {
  const groups = new Map<DataCheckKind, DataCheckEntry[]>();
  for (const entry of entries) groups.set(entry.kind, [...(groups.get(entry.kind) ?? []), entry]);

  return (
    <details className="rounded-lg border border-slate-200 bg-white p-4" aria-label="Data Check">
      <summary className="cursor-pointer text-xl font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
        Data Check: {entries.length === 0 ? 'no problems found' : `${entries.length} ${entries.length === 1 ? 'thing' : 'things'} to know about your file`}
      </summary>
      <p className="mt-2 text-slate-600">
        Every row of your file is either on a list above, counted as not stuck, or explained here.
      </p>
      <div className="mt-3 space-y-4">
        {[...groups].map(([kind, group]) => (
          <section key={kind}>
            <h3 className="font-semibold text-slate-800">{KIND_TITLES[kind]}</h3>
            <ul className="mt-1 space-y-2">
              {group.map((entry, i) => (
                <li key={i} className="rounded-md bg-slate-50 px-3 py-2">
                  <p className="text-slate-900">{entry.message}</p>
                  <p className="text-sm text-slate-700">What we did: {entry.action}</p>
                  {entry.rows.length > 0 && <p className="text-sm text-slate-600">{lines(entry.rows)}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}
