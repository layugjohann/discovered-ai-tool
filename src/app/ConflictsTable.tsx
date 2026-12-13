import { useId, useState } from 'react';
import type { ConflictingLine, ConflictItem } from '../core';
import { linkButton } from './buttons';
import { PAGE_SIZE } from './CandidatesTable';
import { count, shortDate } from './format';

export const CONFLICTS_HEADING = 'Check these first: lines disagree in the export';

interface Props {
  /** Names the table for screen readers, e.g. "Conflicting Applications for Mike Torres". */
  label: string;
  items: ConflictItem[];
  /** Added to the footer when the list is cut short, e.g. what the email draft does with the rest. */
  footerNote?: (shown: number) => string;
  /** Heading level of the section title: 3 on a Hiring Manager's page, 4 inside a job on the Unassigned List. */
  level?: 3 | 4;
}

/** "Line 25", "Lines 5 and 47". */
const lineLabel = (lines: number[]) =>
  lines.length === 1 ? `Line ${lines[0]}` : `Lines ${lines.slice(0, -1).join(', ')} and ${lines[lines.length - 1]}`;

function LineSays({ line }: { line: ConflictingLine }) {
  const when = line.statusDate ? shortDate(line.statusDate) : line.rawDate.trim() || 'no date recorded';
  return (
    <li>
      <span className="font-medium text-slate-900">{line.status || 'No Status'}</span>
      <span className="text-slate-700">, {when}</span>
      <span className="text-xs text-slate-500"> · </span>
      <span className="whitespace-nowrap text-xs text-slate-500">{lineLabel(line.lines)}</span>
    </li>
  );
}

/**
 * Conflicting Applications: lines that disagree on Status or Status Date. The tool did not choose
 * between them, so every line is shown, with no Days Stuck. 50 at a time, like the other tables.
 */
export default function ConflictsTable({ label, items, footerNote, level = 3 }: Props) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const headingId = useId();
  const footerId = useId();
  const visible = items.slice(0, shown);
  const cut = items.length > visible.length;
  const Heading = level === 3 ? 'h3' : 'h4';

  return (
    <section aria-labelledby={headingId}>
      <Heading id={headingId} className={level === 3 ? 'text-base font-semibold text-slate-900' : 'text-sm font-semibold text-slate-900'}>
        {CONFLICTS_HEADING}
      </Heading>
      <p className="mb-3 text-sm text-slate-600">
        {/* Worded as the email's intro (src/core/email.ts), so the page and the draft say the same thing. */}
        The export has different Statuses or dates for these. We haven't guessed which is right. Please check them in
        Discovered.
      </p>
      <div className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table aria-label={label} aria-describedby={cut ? footerId : undefined} className="w-full text-left text-sm lg:min-w-[40rem]">
            <thead className="bg-amber-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Candidate</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Job</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">What each Line says</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Next Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map(({ application: app, nextAction }) => (
                <tr key={app.id} className="align-top">
                  <th scope="row" className="px-4 py-3 text-left font-normal">
                    <span className="block font-medium text-slate-900">{app.candidateName || 'Candidate with no name'}</span>
                    <span className="block break-all text-xs text-slate-500">{app.email ?? 'No email address'}</span>
                  </th>
                  <td className="px-4 py-3 font-medium text-slate-900">{app.jobTitle || 'No job title'}</td>
                  <td className="px-4 py-3">
                    <ul className="space-y-0.5">
                      {(app.conflictingLines ?? []).map((line) => (
                        <LineSays key={line.lines.join(',')} line={line} />
                      ))}
                    </ul>
                  </td>
                  <td className="px-4 py-3 text-slate-800">{nextAction}</td>
                </tr>
              ))}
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
    </section>
  );
}
