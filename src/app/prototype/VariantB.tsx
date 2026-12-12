// PROTOTYPE — Variant B: "Triage table + outbox". One dense, filterable table of every Stuck
// Application across all Hiring Managers; emails live in a right-hand Outbox you tick off as you send.
// Data Check is grouped into a one-line tally that expands.
import { useMemo, useState } from 'react';
import type { StuckItem } from '../../core';
import { lineRanges, overBy, type ProtoData } from './data';

export const name = 'Triage table + outbox';

const PAGE = 50;

export default function VariantB({ data }: { data: ProtoData }) {
  const { report, fileName, parsed } = data;
  const [manager, setManager] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [checkOpen, setCheckOpen] = useState(false);

  const rows = useMemo(() => {
    const all: (StuckItem & { mgr: string })[] = [];
    for (const l of report.stuckLists) for (const i of [...l.items, ...l.undated]) all.push({ ...i, mgr: l.hiringManager });
    for (const i of [...report.unassigned.items, ...report.unassigned.undated]) all.push({ ...i, mgr: '' });
    return all;
  }, [report]);
  const statuses = useMemo(() => [...new Set(rows.map((r) => r.application.status))].sort(), [rows]);
  const filtered = rows.filter(
    (r) =>
      (manager === 'all' || r.mgr === manager) &&
      (status === 'all' || r.application.status === status) &&
      (!q || `${r.application.candidateName} ${r.application.jobTitle}`.toLowerCase().includes(q.toLowerCase())),
  );

  const groups = useMemo(() => {
    const m = new Map<string, { title: string; count: number; lines: number[] }>();
    for (const e of report.dataCheck) {
      const g = m.get(e.kind) ?? { title: e.kind.replace(/-/g, ' '), count: 0, lines: [] };
      g.count++;
      g.lines.push(...e.rows);
      m.set(e.kind, g);
    }
    return [...m.values()];
  }, [report]);

  const stat = (label: string, value: number, tone = 'text-white') => (
    <div>
      <div className={`text-2xl font-semibold tabular-nums ${tone}`}>{value.toLocaleString()}</div>
      <div className="text-xs uppercase tracking-wider text-zinc-400">{label}</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900">
      <header className="bg-zinc-900 px-6 pb-5 pt-4 text-white">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold tracking-wide">
            STUCK CANDIDATES <span className="ml-2 font-normal text-zinc-400">/ {fileName} / as of {report.asOfDate}</span>
          </div>
          <div className="text-xs text-emerald-400">● Processed locally — nothing uploaded</div>
        </div>
        <div className="mt-5 flex gap-10">
          {stat('Applications', parsed.applications.length)}
          {stat('Stuck', report.outcomes.stuck, 'text-rose-400')}
          {stat('No Status Date', report.outcomes.undated, 'text-amber-300')}
          {stat('Hiring Managers', report.stuckLists.length)}
          {stat('Emails sent', sent.size, 'text-emerald-400')}
        </div>
      </header>

      {report.dataCheck.length > 0 && (
        <div className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-sm">
          <button className="flex w-full items-center gap-3 text-left" onClick={() => setCheckOpen((o) => !o)}>
            <span className="font-semibold text-amber-900">Data Check</span>
            <span className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <span key={g.title} className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                  {g.title} · {g.lines.length || g.count}
                </span>
              ))}
            </span>
            <span className="ml-auto text-amber-800">{checkOpen ? 'Hide' : 'Details'}</span>
          </button>
          {checkOpen && (
            <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pb-2">
              {report.dataCheck.map((e, i) => (
                <li key={i} className="grid grid-cols-[1fr_1fr_auto] gap-4 border-t border-amber-200/60 pt-1 text-xs">
                  <span>{e.message}</span>
                  <span className="text-amber-900/70">{e.action}</span>
                  <span className="font-mono text-amber-900/70">{e.rows.length ? lineRanges(e.rows, 4) : '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex gap-6 p-6">
        <section className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search candidate or job…"
              className="w-64 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm"
            />
            <select value={manager} onChange={(e) => setManager(e.target.value)} className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm">
              <option value="all">All Hiring Managers</option>
              {report.stuckLists.map((l) => (
                <option key={l.hiringManager}>{l.hiringManager}</option>
              ))}
              <option value="">Unassigned</option>
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm">
              <option value="all">All Statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s || '(no Status)'}
                </option>
              ))}
            </select>
            <span className="ml-auto text-sm text-zinc-500">{filtered.length.toLocaleString()} Applications</span>
          </div>
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Days</th>
                  <th className="px-3 py-2 font-medium">Candidate</th>
                  <th className="px-3 py-2 font-medium">Job</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Hiring Manager</th>
                  <th className="px-3 py-2 font-medium">Next Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, shown).map((r) => (
                  <tr key={r.application.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50">
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {r.daysStuck === null ? (
                        <span className="text-amber-700">—</span>
                      ) : (
                        <>
                          <span className="font-semibold">{r.daysStuck}</span>
                          <span className="ml-1 text-xs text-rose-600">+{overBy(r)}</span>
                        </>
                      )}
                    </td>
                    <td className="px-3 py-2 font-medium">{r.application.candidateName || '—'}</td>
                    <td className="px-3 py-2 text-zinc-700">{r.application.jobTitle}</td>
                    <td className="px-3 py-2 text-zinc-600">{r.application.status || '—'}</td>
                    <td className="px-3 py-2">{r.mgr || <span className="text-amber-700">Unassigned</span>}</td>
                    <td className="px-3 py-2 text-zinc-600">{r.nextAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length > shown && (
              <button className="w-full border-t border-zinc-200 py-2 text-sm text-zinc-600 hover:bg-zinc-50" onClick={() => setShown((s) => s + PAGE)}>
                Show {PAGE} more ({(filtered.length - shown).toLocaleString()} left)
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-zinc-500">Days = Days Stuck; red number = days past the Status's Threshold.</p>
        </section>

        <aside className="w-80 shrink-0">
          <div className="sticky top-6 rounded-lg border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 px-4 py-3">
              <div className="text-sm font-semibold">Outbox</div>
              <div className="text-xs text-zinc-500">One email draft per Hiring Manager</div>
            </div>
            <ul className="divide-y divide-zinc-100">
              {report.stuckLists.map((l) => {
                const done = sent.has(l.hiringManager);
                return (
                  <li key={l.hiringManager} className="flex items-center gap-3 px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() =>
                        setSent((s) => {
                          const n = new Set(s);
                          if (done) n.delete(l.hiringManager);
                          else n.add(l.hiringManager);
                          return n;
                        })
                      }
                      aria-label={`Mark ${l.hiringManager} sent`}
                    />
                    <button className={`flex-1 text-left text-sm ${done ? 'text-zinc-400 line-through' : ''}`} onClick={() => setManager(l.hiringManager)}>
                      {l.hiringManager}
                      <span className="ml-1 text-xs text-zinc-500">({l.items.length + l.undated.length})</span>
                    </button>
                    <button className="rounded border border-zinc-300 px-2 py-0.5 text-xs hover:bg-zinc-50">.eml</button>
                    <button className="rounded border border-zinc-300 px-2 py-0.5 text-xs hover:bg-zinc-50">Copy</button>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-zinc-200 p-3">
              <button className="w-full rounded-md bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-800">
                Download all drafts
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
