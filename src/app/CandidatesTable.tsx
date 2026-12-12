import { useId, useState } from 'react';
import type { StuckItem } from '../core';
import { linkButton } from './buttons';
import { count, days } from './format';

/** Rows shown at first, and added by each "Show 50 more". The email draft names the same number. */
export const PAGE_SIZE = 50;

interface CandidateGroup {
  name: string;
  email: string | null;
  items: StuckItem[];
}

/** Groups items by Candidate, in the order each Candidate first appears (so Days Stuck order is kept). */
function byCandidate(items: StuckItem[]): CandidateGroup[] {
  const groups = new Map<string, CandidateGroup>();
  for (const item of items) {
    const { candidateKey, candidateName, email } = item.application;
    let group = groups.get(candidateKey);
    if (!group) {
      group = { name: candidateName, email, items: [] };
      groups.set(candidateKey, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}

interface Props {
  /** Names the table for screen readers, e.g. "Stuck Applications for Dana Wu". */
  label: string;
  items: StuckItem[];
  /** True for Undated Applications: Days Stuck is unknown. */
  undated?: boolean;
  /** Added to the footer when the list is cut short, e.g. what the email draft does with the rest. */
  footerNote?: (shown: number) => string;
}

/**
 * Candidate, Job and Status, Days Stuck, Next Action. A Candidate with several jobs stays grouped.
 * Shows 50 Applications, then 50 more at a time.
 */
export default function CandidatesTable({ label, items, undated = false, footerNote }: Props) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const footerId = useId();
  // Page first, then group within each page of 50, so the first page is exactly the 50 the email names
  // (the email groups only within its 50 too). A Candidate whose jobs fall on two pages appears on both.
  const visible: { item: StuckItem; group: CandidateGroup; first: boolean }[] = [];
  for (let start = 0; start < Math.min(shown, items.length); start += PAGE_SIZE) {
    for (const group of byCandidate(items.slice(start, start + PAGE_SIZE))) {
      group.items.forEach((item, i) => visible.push({ item, group, first: i === 0 }));
    }
  }
  const cut = items.length > visible.length;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table aria-label={label} aria-describedby={cut ? footerId : undefined} className="w-full text-left text-sm lg:min-w-[40rem]">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">Candidate</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Job and Status</th>
              <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">Days Stuck</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Next Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map(({ item, group, first }) => {
              const app = item.application;
              return (
                <tr key={app.id} className="align-top">
                  {first && (
                    <th scope="row" rowSpan={group.items.length} className="border-r border-slate-100 px-4 py-3 text-left font-normal">
                      <span className="block font-medium text-slate-900">{group.name || 'Candidate with no name'}</span>
                      <span className="block break-all text-xs text-slate-500">{group.email ?? 'No email address'}</span>
                      {group.items.length > 1 && (
                        <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                          ({group.items.length} jobs)
                        </span>
                      )}
                    </th>
                  )}
                  <td className="px-4 py-3">
                    <span className="block font-medium text-slate-900">{app.jobTitle || 'No job title'}</span>
                    <span className="block text-slate-700">{app.status || 'No Status'}</span>
                    <span className="block text-xs text-slate-500">{item.reason}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                    {undated || item.daysStuck === null ? (
                      <span className="text-slate-600">No date · Threshold {item.thresholdDays}</span>
                    ) : (
                      <>
                        <span className="font-semibold text-slate-900">{days(item.daysStuck)}</span>
                        <span className="text-slate-500"> · Threshold {item.thresholdDays}</span>
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-800">{item.nextAction}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {cut && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-sm">
          <p id={footerId} className="text-slate-600">
            Showing {count(visible.length)} of {count(items.length)}.{footerNote ? ` ${footerNote(visible.length)}` : ''}
          </p>
          <button type="button" className={linkButton} onClick={() => setShown((s) => s + PAGE_SIZE)}>
            Show {count(Math.min(PAGE_SIZE, items.length - visible.length))} more
          </button>
        </div>
      )}
    </div>
  );
}
