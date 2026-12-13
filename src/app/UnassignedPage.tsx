import { useId, useState, type FormEvent } from 'react';
import type { ConflictItem, StuckItem } from '../core';
import { linkButton, secondaryButton, textInput } from './buttons';
import CandidatesTable from './CandidatesTable';
import ConflictsTable from './ConflictsTable';
import { plural } from './format';
import { normalizeKey } from './storage';

interface Props {
  items: StuckItem[];
  undated: StuckItem[];
  conflicting: ConflictItem[];
  knownManagers: string[];
  overrides: Record<string, string>;
  onAssign: (jobTitle: string, hiringManager: string) => void;
  onUnassign: (jobTitle: string) => void;
}

interface JobGroup {
  jobTitle: string;
  items: StuckItem[];
  undated: StuckItem[];
  conflicting: ConflictItem[];
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

function byJob(items: StuckItem[], undated: StuckItem[], conflicting: ConflictItem[]): JobGroup[] {
  const groups = new Map<string, JobGroup>();
  const groupFor = (jobTitle: string) => {
    const key = normalizeKey(jobTitle);
    let group = groups.get(key);
    if (!group) {
      group = { jobTitle, items: [], undated: [], conflicting: [] };
      groups.set(key, group);
    }
    return group;
  };
  conflicting.forEach((i) => groupFor(i.application.jobTitle).conflicting.push(i));
  items.forEach((i) => groupFor(i.application.jobTitle).items.push(i));
  undated.forEach((i) => groupFor(i.application.jobTitle).undated.push(i));
  return [...groups.values()].sort((a, b) => byName(a.jobTitle, b.jobTitle));
}

/** Stuck, Undated and Conflicting Applications with no Hiring Manager, grouped by job, each job with its own assign form. */
export default function UnassignedPage({ items, undated, conflicting, knownManagers, overrides, onAssign, onUnassign }: Props) {
  const managersId = useId();
  const jobs = byJob(items, undated, conflicting);
  const assigned = Object.entries(overrides).sort(([a], [b]) => byName(a, b));

  return (
    <section aria-label="Unassigned List" className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Unassigned List</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          These Applications need action, or a check because their lines disagree, but have no Hiring Manager in your file. Choose a Hiring Manager for each job
          and its Applications move onto that person's Stuck List. This browser remembers your choice for next week.
        </p>
      </div>
      <datalist id={managersId}>
        {knownManagers.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      {jobs.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-slate-700">Nothing is unassigned.</p>
      ) : (
        jobs.map((job) => (
          <section
            key={normalizeKey(job.jobTitle)}
            aria-label={job.jobTitle || 'No job title'}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{job.jobTitle || 'No job title'}</h3>
                <p className="text-sm text-slate-600">
                  {plural(job.conflicting.length + job.items.length + job.undated.length, 'Application')}
                </p>
              </div>
              <AssignForm jobTitle={job.jobTitle} managersId={managersId} onAssign={onAssign} />
            </div>
            {job.conflicting.length > 0 && (
              <ConflictsTable
                label={`Conflicting Applications for ${job.jobTitle || 'No job title'}`}
                items={job.conflicting}
                level={4}
              />
            )}
            {job.items.length > 0 && (
              <CandidatesTable label={`Stuck Applications for ${job.jobTitle || 'No job title'}`} items={job.items} />
            )}
            {job.undated.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-900">Check these: no date recorded</h4>
                <CandidatesTable label={`Undated Applications for ${job.jobTitle || 'No job title'}`} items={job.undated} undated />
              </div>
            )}
          </section>
        ))
      )}

      {assigned.length > 0 && (
        <section aria-label="Jobs you have assigned" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="font-semibold text-slate-900">Jobs you have assigned</h3>
          <p className="text-sm text-slate-600">Used only when your file has no Hiring Manager for that job.</p>
          <ul className="mt-2 divide-y divide-slate-100">
            {assigned.map(([job, manager]) => (
              <li key={job} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="text-slate-800">
                  <span className="font-medium">{job}</span> → {manager}
                </span>
                <button type="button" className={linkButton} onClick={() => onUnassign(job)} aria-label={`Stop assigning ${job} to ${manager}`}>
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </section>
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
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <div>
        <label htmlFor={inputId} className="block text-xs font-medium text-slate-600">
          Choose a Hiring Manager
          <span className="sr-only"> for {jobTitle || 'No job title'}</span>
        </label>
        <input
          id={inputId}
          list={managersId}
          value={manager}
          onChange={(e) => setManager(e.target.value)}
          placeholder="Hiring Manager's name"
          className={`mt-1 w-56 ${textInput}`}
        />
      </div>
      <button type="submit" className={secondaryButton} disabled={!manager.trim()}>
        Assign
      </button>
    </form>
  );
}
