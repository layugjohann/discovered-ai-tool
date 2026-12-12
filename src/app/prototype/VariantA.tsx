// PROTOTYPE — Variant A: "Workspace". Master–detail like a mail client.
// Left rail = Hiring Managers (+ Unassigned, Data Check). Right = one Stuck List at a time,
// with the email draft as the primary object. Only one list is ever on screen, so 12k lines stay usable.
import { useMemo, useState } from 'react';
import { renderEmail, type StuckItem } from '../../core';
import { days, initials, lineRanges, type ProtoData } from './data';

const PAGE = 25;

type View = { kind: 'manager'; name: string } | { kind: 'unassigned' } | { kind: 'check' };

export const name = 'Workspace (master–detail)';

function Meter({ item }: { item: StuckItem }) {
  const d = item.daysStuck ?? 0;
  const pct = Math.min(100, (item.thresholdDays / Math.max(d, 1)) * 100);
  return (
    <div className="w-36">
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-slate-900 tabular-nums">{days(d)}</span>
        <span className="text-slate-500 tabular-nums">limit {item.thresholdDays}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rose-200">
        <div className="h-full bg-slate-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function ItemsTable({ items, undated }: { items: StuckItem[]; undated: StuckItem[] }) {
  const [shown, setShown] = useState(PAGE);
  const all = [...items, ...undated];
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2.5 font-medium">Candidate</th>
            <th className="px-4 py-2.5 font-medium">Job · Status</th>
            <th className="px-4 py-2.5 font-medium">Days Stuck</th>
            <th className="px-4 py-2.5 font-medium">Next Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {all.slice(0, shown).map((i) => (
            <tr key={i.application.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3">
                <div className="font-medium text-slate-900">{i.application.candidateName || 'No name'}</div>
                <div className="text-xs text-slate-500">{i.application.email ?? 'no email'}</div>
              </td>
              <td className="px-4 py-3">
                <div className="text-slate-800">{i.application.jobTitle}</div>
                <div className="text-xs text-slate-500">{i.application.status || 'No Status'}</div>
              </td>
              <td className="px-4 py-3">
                {i.daysStuck === null ? (
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">No date</span>
                ) : (
                  <Meter item={i} />
                )}
              </td>
              <td className="px-4 py-3 text-slate-700">{i.nextAction}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {all.length > shown && (
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-sm">
          <span className="text-slate-500">
            Showing {shown} of {all.length}. The email draft includes all of them.
          </span>
          <button className="font-medium text-indigo-600 hover:text-indigo-800" onClick={() => setShown((s) => s + 100)}>
            Show 100 more
          </button>
        </div>
      )}
    </div>
  );
}

export default function VariantA({ data }: { data: ProtoData }) {
  const { report, fileName } = data;
  const [view, setView] = useState<View>(() =>
    report.stuckLists[0] ? { kind: 'manager', name: report.stuckLists[0].hiringManager } : { kind: 'check' },
  );
  const [tab, setTab] = useState<'list' | 'email'>('list');
  const [email, setEmail] = useState('');
  const list = view.kind === 'manager' ? report.stuckLists.find((l) => l.hiringManager === view.name) : undefined;
  const unassignedCount = report.unassigned.items.length + report.unassigned.undated.length;
  const draft = useMemo(
    () => (list ? renderEmail(list, { asOfDate: report.asOfDate, to: email || null }) : null),
    [list, report.asOfDate, email],
  );

  const navItem = (active: boolean) =>
    `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${
      active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60'
    }`;

  return (
    <div className="flex h-screen flex-col bg-slate-100 font-sans text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">SC</div>
          <div>
            <div className="text-sm font-semibold">Stuck Candidates</div>
            <div className="text-xs text-slate-500">Weekly follow-ups from your Discovered Export</div>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-700">📄 {fileName}</span>
          <span className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-700">As of {report.asOfDate}</span>
          <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-emerald-700">🔒 Stays on this computer</span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-72 shrink-0 overflow-y-auto border-r border-slate-200 p-3">
          <div className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Hiring Managers · {report.stuckLists.length}
          </div>
          {report.stuckLists.map((l) => {
            const active = view.kind === 'manager' && view.name === l.hiringManager;
            return (
              <button key={l.hiringManager} className={navItem(active)} onClick={() => setView({ kind: 'manager', name: l.hiringManager })}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {initials(l.hiringManager)}
                </span>
                <span className="flex-1 truncate font-medium">{l.hiringManager}</span>
                <span className="tabular-nums text-slate-500">{l.items.length + l.undated.length}</span>
              </button>
            );
          })}
          <div className="mt-4 px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Needs you</div>
          <button className={navItem(view.kind === 'unassigned')} onClick={() => setView({ kind: 'unassigned' })}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-amber-100 text-xs text-amber-700">?</span>
            <span className="flex-1 font-medium">Unassigned List</span>
            <span className="tabular-nums text-slate-500">{unassignedCount}</span>
          </button>
          <button className={navItem(view.kind === 'check')} onClick={() => setView({ kind: 'check' })}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-200 text-xs text-slate-700">✓</span>
            <span className="flex-1 font-medium">Data Check</span>
            <span className="tabular-nums text-slate-500">{report.dataCheck.length}</span>
          </button>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto p-6">
          {list && draft && (
            <div className="mx-auto max-w-5xl space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">{list.hiringManager}</h1>
                  <p className="text-sm text-slate-500">
                    {list.items.length} Stuck · {list.undated.length} with no Status Date
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={`${list.hiringManager.split(' ')[0].toLowerCase()}@company.com`}
                    className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <button className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
                    Copy text
                  </button>
                  <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700">
                    Download draft
                  </button>
                </div>
              </div>
              <div className="flex gap-1 border-b border-slate-200">
                {(['list', 'email'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                      tab === t ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t === 'list' ? 'Candidates' : 'Email preview'}
                  </button>
                ))}
              </div>
              {tab === 'list' ? (
                <ItemsTable key={list.hiringManager} items={list.items} undated={list.undated} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-5 py-3 text-sm">
                    <div>
                      <span className="text-slate-500">To: </span>
                      {email || <span className="text-amber-700">add an address above</span>}
                    </div>
                    <div>
                      <span className="text-slate-500">Subject: </span>
                      <span className="font-medium">{draft.subject}</span>
                    </div>
                  </div>
                  <iframe title="Email preview" sandbox="" srcDoc={draft.html} className="h-[60vh] w-full" />
                </div>
              )}
            </div>
          )}

          {view.kind === 'unassigned' && (
            <div className="mx-auto max-w-5xl space-y-4">
              <h1 className="text-2xl font-semibold tracking-tight">Unassigned List</h1>
              <p className="text-sm text-slate-500">These jobs have no Hiring Manager in the Export. Pick one per job.</p>
              <ItemsTable items={report.unassigned.items} undated={report.unassigned.undated} />
            </div>
          )}

          {view.kind === 'check' && (
            <div className="mx-auto max-w-3xl space-y-3">
              <h1 className="text-2xl font-semibold tracking-tight">Data Check</h1>
              {report.dataCheck.map((e, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-sm font-medium">{e.message}</div>
                  <div className="mt-1 text-sm text-slate-600">What we did: {e.action}</div>
                  {e.rows.length > 0 && <div className="mt-1 font-mono text-xs text-slate-500">Lines {lineRanges(e.rows)}</div>}
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
