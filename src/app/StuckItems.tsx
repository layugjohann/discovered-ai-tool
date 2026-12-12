import type { StuckItem } from '../core';

interface CandidateGroup {
  key: string;
  name: string;
  email: string | null;
  items: StuckItem[];
}

/** Groups items by Candidate, in the order each Candidate first appears (so Days Stuck order is kept). */
function byCandidate(items: StuckItem[]): CandidateGroup[] {
  const groups = new Map<string, CandidateGroup>();
  for (const item of items) {
    const a = item.application;
    let group = groups.get(a.candidateKey);
    if (!group) {
      group = { key: a.candidateKey, name: a.candidateName, email: a.email, items: [] };
      groups.set(a.candidateKey, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

/** "Long overdue" once an Application has waited at least twice its Threshold. */
function Severity({ item }: { item: StuckItem }) {
  const daysStuck = item.daysStuck ?? 0;
  const long = daysStuck >= Math.max(item.thresholdDays * 2, item.thresholdDays + 1);
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-sm font-medium ${
        long ? 'bg-rose-100 text-rose-900' : 'bg-amber-100 text-amber-900'
      }`}
    >
      {days(daysStuck)} · {long ? 'Long overdue' : 'Overdue'}
    </span>
  );
}

function CandidateList({ items, dated }: { items: StuckItem[]; dated: boolean }) {
  return (
    <ul className="divide-y divide-slate-100">
      {byCandidate(items).map((c) => (
        <li key={c.key} className="py-2">
          <p className="font-medium text-slate-900">
            {c.name || 'Candidate with no name'}
            {c.email && <span className="ml-2 text-sm font-normal text-slate-600">{c.email}</span>}
            {c.items.length > 1 && (
              <span className="ml-2 text-sm font-normal text-slate-600">({c.items.length} jobs)</span>
            )}
          </p>
          <ul className="mt-1 space-y-1">
            {c.items.map((item) => (
              <li key={item.application.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pl-4">
                {dated && <Severity item={item} />}
                <span className="text-slate-800">
                  <span className="font-medium">{item.application.jobTitle}</span>: {item.reason}
                </span>
                <span className="text-slate-600">Next: {item.nextAction}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Stuck Applications (by Days Stuck) then the "no date recorded" ones. */
export default function StuckItems({ items, undated }: { items: StuckItem[]; undated: StuckItem[] }) {
  return (
    <>
      {items.length > 0 && <CandidateList items={items} dated />}
      {undated.length > 0 && (
        <div className="mt-3">
          <h4 className="font-semibold text-slate-800">Check these: no date recorded</h4>
          <p className="text-sm text-slate-600">We can't tell how long these have been waiting.</p>
          <CandidateList items={undated} dated={false} />
        </div>
      )}
    </>
  );
}
