import { useId, useState, type FormEvent } from 'react';
import type { StuckItem } from '../core';
import { buttonClass } from './ManagerCard';
import { normalizeKey } from './storage';
import StuckItems from './StuckItems';

interface Props {
  items: StuckItem[];
  undated: StuckItem[];
  knownManagers: string[];
  overrides: Record<string, string>;
  onAssign: (jobTitle: string, hiringManager: string) => void;
  onUnassign: (jobTitle: string) => void;
}

interface JobGroup {
  jobTitle: string;
  items: StuckItem[];
  undated: StuckItem[];
}

function byJob(items: StuckItem[], undated: StuckItem[]): JobGroup[] {
  const groups = new Map<string, JobGroup>();
  const add = (item: StuckItem, list: 'items' | 'undated') => {
    const key = normalizeKey(item.application.jobTitle);
    let group = groups.get(key);
    if (!group) {
      group = { jobTitle: item.application.jobTitle, items: [], undated: [] };
      groups.set(key, group);
    }
    group[list].push(item);
  };
  items.forEach((i) => add(i, 'items'));
  undated.forEach((i) => add(i, 'undated'));
  return [...groups.values()].sort((a, b) => a.jobTitle.localeCompare(b.jobTitle));
}

export default function UnassignedCard({ items, undated, knownManagers, overrides, onAssign, onUnassign }: Props) {
  const managersId = useId();
  const jobs = byJob(items, undated);
  const assigned = Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b));

  return (
    <section aria-label="Unassigned List" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-xl font-semibold text-slate-900">Unassigned List</h2>
      <p className="text-slate-600">
        These Applications need action but have no Hiring Manager in your file. Assign the job to someone and they move
        onto that person's list. This browser remembers your choice for next week.
      </p>
      <datalist id={managersId}>
        {knownManagers.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      {jobs.length === 0 ? (
        <p className="mt-3 text-slate-700">Nothing is unassigned.</p>
      ) : (
        <div className="mt-3 space-y-4">
          {jobs.map((job) => (
            <div key={normalizeKey(job.jobTitle)} className="rounded-md border border-slate-100 p-3">
              <h3 className="text-lg font-semibold text-slate-900">{job.jobTitle || 'No job title'}</h3>
              <AssignForm jobTitle={job.jobTitle} managersId={managersId} onAssign={onAssign} />
              <div className="mt-2">
                <StuckItems items={job.items} undated={job.undated} />
              </div>
            </div>
          ))}
        </div>
      )}

      {assigned.length > 0 && (
        <div className="mt-4">
          <h3 className="font-semibold text-slate-800">Jobs you have assigned</h3>
          <p className="text-sm text-slate-600">Used only when your file has no Hiring Manager for that job.</p>
          <ul className="mt-1 space-y-1">
            {assigned.map(([job, manager]) => (
              <li key={job} className="flex flex-wrap items-center gap-2">
                <span>
                  {job} → {manager}
                </span>
                <button
                  type="button"
                  className="rounded px-1 text-sm text-sky-800 underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  onClick={() => onUnassign(job)}
                  aria-label={`Stop assigning ${job} to ${manager}`}
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function AssignForm({
  jobTitle,
  managersId,
  onAssign,
}: {
  jobTitle: string;
  managersId: string;
  onAssign: (jobTitle: string, hiringManager: string) => void;
}) {
  const inputId = useId();
  const [manager, setManager] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (manager.trim()) onAssign(jobTitle, manager.trim());
  };
  return (
    <form onSubmit={submit} className="mt-1 flex flex-wrap items-center gap-2">
      <label htmlFor={inputId} className="text-slate-700">
        Assign this job to…
      </label>
      <input
        id={inputId}
        list={managersId}
        value={manager}
        onChange={(e) => setManager(e.target.value)}
        aria-label={`Assign ${jobTitle} to`}
        placeholder="Hiring Manager's name"
        className="rounded border border-slate-300 px-2 py-1 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      />
      <button type="submit" className={buttonClass} disabled={!manager.trim()}>
        Assign
      </button>
    </form>
  );
}
