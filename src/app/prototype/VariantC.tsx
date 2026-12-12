// PROTOTYPE — Variant C: "Weekly briefing". A guided, editorial single column read top to bottom:
// a headline sentence, then three numbered steps (check the file → send the lists → route the rest).
// Each Hiring Manager is a collapsed row showing only the 3 longest waits; expanding shows 10 + "N more in the email".
import { useState } from 'react';
import type { StuckList } from '../../core';
import { days, lineRanges, type ProtoData } from './data';

export const name = 'Weekly briefing (guided steps)';

const PREVIEW = 3;
const EXPANDED = 10;

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="relative border-l-2 border-stone-200 pb-10 pl-10">
      <span
        className={`absolute -left-[17px] top-0 grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${
          done ? 'bg-emerald-600 text-white' : 'bg-stone-900 text-white'
        }`}
      >
        {done ? '✓' : n}
      </span>
      <h2 className="font-serif text-2xl text-stone-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ManagerRow({ list, asOf }: { list: StuckList; asOf: string }) {
  const [open, setOpen] = useState(false);
  const all = [...list.items, ...list.undated];
  const visible = all.slice(0, open ? EXPANDED : PREVIEW);
  const rest = all.length - visible.length;
  const longest = list.items[0]?.daysStuck;
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-lg font-semibold text-stone-900">{list.hiringManager}</div>
          <div className="text-sm text-stone-500">
            {all.length} waiting{longest != null && <> · longest {days(longest)}</>}
          </div>
        </div>
        <div className="flex gap-2">
          <button className="rounded-full border border-stone-300 px-4 py-1.5 text-sm text-stone-700 hover:bg-stone-50">Copy text</button>
          <button className="rounded-full bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800">
            Download email for {list.hiringManager.split(' ')[0]}
          </button>
        </div>
      </div>
      <ol className="mt-4 space-y-2">
        {visible.map((i) => (
          <li key={i.application.id} className="grid grid-cols-[7rem_1fr] gap-4 text-sm">
            <span className="text-right tabular-nums text-stone-500">
              {i.daysStuck === null ? 'no date' : days(i.daysStuck)}
              {i.daysStuck !== null && <span className="block text-xs text-stone-400">limit {i.thresholdDays}</span>}
            </span>
            <span>
              <span className="font-medium text-stone-900">{i.application.candidateName || 'No name'}</span>
              <span className="text-stone-500"> · {i.application.jobTitle}</span>
              <span className="block text-stone-600">
                {i.reason}. <span className="text-teal-800">→ {i.nextAction}</span>
              </span>
            </span>
          </li>
        ))}
      </ol>
      {(rest > 0 || open) && (
        <button className="mt-3 text-sm font-medium text-teal-800 hover:underline" onClick={() => setOpen((o) => !o)}>
          {open ? 'Show less' : `Show more`}
          {rest > 0 && <span className="font-normal text-stone-500"> · {rest.toLocaleString()} more are in the email{asOf ? '' : ''}</span>}
        </button>
      )}
    </div>
  );
}

export default function VariantC({ data }: { data: ProtoData }) {
  const { report, fileName, parsed } = data;
  const stuckTotal = report.outcomes.stuck + report.outcomes.undated;
  const byKind = new Map<string, { message: string; action: string; rows: number[]; n: number }>();
  for (const e of report.dataCheck) {
    const g = byKind.get(e.kind);
    if (g) {
      g.n++;
      g.rows.push(...e.rows);
    } else byKind.set(e.kind, { message: e.message, action: e.action, rows: [...e.rows], n: 1 });
  }
  const unassigned = report.unassigned.items.length + report.unassigned.undated.length;

  return (
    <div className="min-h-screen bg-stone-50 pb-24 font-sans text-stone-800">
      <div className="mx-auto max-w-3xl px-6 pt-14">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">Stuck Candidates · week of {report.asOfDate}</div>
        <h1 className="mt-3 font-serif text-4xl leading-tight text-stone-900">
          {stuckTotal.toLocaleString()} Applications are waiting on {report.stuckLists.length} Hiring Managers.
        </h1>
        <p className="mt-3 text-lg text-stone-600">
          From <span className="font-medium text-stone-800">{fileName}</span>, {parsed.applications.length.toLocaleString()} Applications
          checked. Your file never left this computer.
        </p>

        <div className="mt-12">
          <Step n={1} title="Check your file" done={byKind.size === 0}>
            {byKind.size === 0 ? (
              <p className="text-stone-600">Nothing odd in this Export.</p>
            ) : (
              <details className="group rounded-2xl border border-stone-200 bg-white">
                <summary className="cursor-pointer list-none px-5 py-4 text-sm">
                  <span className="font-medium text-stone-900">{byKind.size} kinds of problem</span>
                  <span className="text-stone-500"> across {report.dataCheck.length} entries. Each one was handled; open to see how.</span>
                </summary>
                <ul className="divide-y divide-stone-100 border-t border-stone-100">
                  {[...byKind.entries()].map(([kind, g]) => (
                    <li key={kind} className="px-5 py-3 text-sm">
                      <div className="text-stone-900">
                        {g.n > 1 ? `${g.n}× ` : ''}
                        {g.message}
                      </div>
                      <div className="text-stone-500">
                        {g.action}
                        {g.rows.length > 0 && <span className="font-mono text-xs"> · lines {lineRanges(g.rows, 6)}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Step>

          <Step n={2} title="Send each Hiring Manager their Stuck List">
            <div className="space-y-4">
              {report.stuckLists.map((l) => (
                <ManagerRow key={l.hiringManager} list={l} asOf={report.asOfDate} />
              ))}
            </div>
          </Step>

          <Step n={3} title="Route the Unassigned List" done={unassigned === 0}>
            <p className="text-stone-600">
              {unassigned === 0
                ? 'Every Stuck Application has a Hiring Manager.'
                : `${unassigned.toLocaleString()} Applications have no Hiring Manager. Choose one per job and they join that Stuck List.`}
            </p>
          </Step>
        </div>
      </div>
    </div>
  );
}
