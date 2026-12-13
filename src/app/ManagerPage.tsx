import { useId, useMemo, useState } from 'react';
import { renderEmail, type IsoDate, type StuckList } from '../core';
import { primaryButton, secondaryButton, textInput } from './buttons';
import CandidatesTable, { PAGE_SIZE } from './CandidatesTable';
import ConflictsTable from './ConflictsTable';
import { count } from './format';
import { copyText, downloadFile, draftFileName } from './output';
import Tabs from './Tabs';

interface Props {
  list: StuckList;
  asOfDate: IsoDate;
  email: string;
  onEmailChange: (email: string) => void;
  /** Called once the draft has been downloaded or copied. */
  onDrafted: () => void;
}

/** What the email does with a list longer than the page shows. */
const emailNote = (total: number) => (shown: number) =>
  total <= PAGE_SIZE
    ? ''
    : shown <= PAGE_SIZE
      ? `The email names these ${count(PAGE_SIZE)} and counts the rest.`
      : `The email names the first ${count(PAGE_SIZE)} and counts the rest.`;

/** One Hiring Manager's Stuck List: their email address, the draft buttons, and the Candidates / Email preview tabs. */
export default function ManagerPage({ list, asOfDate, email, onEmailChange, onDrafted }: Props) {
  const emailId = useId();
  const warningId = useId();
  const [tab, setTab] = useState<'candidates' | 'email'>('candidates');
  // Remembers which text the last copy was for, so the message disappears once the draft changes.
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  const firstName = list.hiringManager.split(' ')[0] || list.hiringManager;
  const to = email.trim() === '' ? null : email.trim();

  const draft = useMemo(() => renderEmail(list, { asOfDate, to }), [list, asOfDate, to]);

  const download = () => {
    downloadFile(draftFileName(list.hiringManager, asOfDate), draft.eml, 'message/rfc822');
    onDrafted();
  };
  const copy = async () => {
    const ok = await copyText(draft.text);
    setCopied({ text: draft.text, ok });
    if (ok) onDrafted();
  };
  const copyResult = copied && copied.text === draft.text ? copied.ok : null;

  const counts = [
    list.conflicting.length > 0 && `${count(list.conflicting.length)} to check: lines disagree`,
    `${count(list.items.length)} Stuck`,
    list.undated.length > 0 && `${count(list.undated.length)} with no date recorded`,
  ].filter(Boolean);

  return (
    <article aria-label={`Stuck List for ${list.hiringManager}`} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h2 id={`${emailId}-title`} className="text-2xl font-semibold tracking-tight text-slate-900">
            {list.hiringManager}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{counts.join(' · ')}</p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor={emailId} className="block text-xs font-medium text-slate-600">
              Email address for {list.hiringManager}
            </label>
            <input
              id={emailId}
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              aria-describedby={to === null ? warningId : undefined}
              placeholder="name@company.com"
              className={`mt-1 w-64 ${textInput}`}
            />
          </div>
          <button type="button" className={secondaryButton} onClick={copy}>
            Copy email text
          </button>
          <button type="button" className={primaryButton} onClick={download}>
            Download email draft
          </button>
        </div>
      </div>

      <div className="-mt-3 flex flex-wrap justify-end gap-x-4 text-sm" aria-live="polite">
        {to === null && (
          <p id={warningId} className="text-amber-800">
            No email address yet. Add {firstName}'s address so the draft is ready to send; this browser will remember it.
          </p>
        )}
        <p role="status" className="text-slate-600">
          {copyResult === true && 'Copied. Paste it into a new email.'}
          {copyResult === false && "Couldn't copy. Use Download email draft instead."}
        </p>
      </div>

      <Tabs
        label={`${list.hiringManager}'s Stuck List`}
        selected={tab}
        onSelect={setTab}
        tabs={[
          {
            key: 'candidates',
            label: `Candidates (${count(
              new Set([...list.conflicting, ...list.items, ...list.undated].map((i) => i.application.candidateKey)).size,
            )})`,
            panel: () => (
              <div className="space-y-8">
                {list.conflicting.length > 0 && (
                  <ConflictsTable
                    key={`conflicting-${list.hiringManager}`}
                    label={`Conflicting Applications for ${list.hiringManager}`}
                    items={list.conflicting}
                    footerNote={emailNote(list.conflicting.length)}
                  />
                )}
                {list.items.length > 0 && (
                  <CandidatesTable
                    key={`stuck-${list.hiringManager}`}
                    label={`Stuck Applications for ${list.hiringManager}`}
                    items={list.items}
                    footerNote={emailNote(list.items.length)}
                  />
                )}
                {list.undated.length > 0 && (
                  <section aria-labelledby={`${emailId}-undated`}>
                    <h3 id={`${emailId}-undated`} className="text-base font-semibold text-slate-900">
                      Check these: no date recorded
                    </h3>
                    <p className="mb-3 text-sm text-slate-600">
                      We can't tell how long {list.undated.length === 1 ? 'this Application has' : 'these Applications have'}{' '}
                      been waiting.
                    </p>
                    <CandidatesTable
                      key={`undated-${list.hiringManager}`}
                      label={`Undated Applications for ${list.hiringManager}`}
                      items={list.undated}
                      undated
                      footerNote={emailNote(list.undated.length)}
                    />
                  </section>
                )}
              </div>
            ),
          },
          {
            key: 'email',
            label: 'Email preview',
            panel: () => (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-slate-100 px-5 py-3 text-sm">
                  <dt className="text-slate-500">To</dt>
                  <dd className="text-slate-900">
                    {draft.to ?? <span className="text-amber-800">No email address yet: add one above</span>}
                  </dd>
                  <dt className="text-slate-500">Subject</dt>
                  <dd className="font-medium text-slate-900">{draft.subject}</dd>
                </dl>
                <iframe
                  title={`Email draft for ${list.hiringManager}`}
                  sandbox=""
                  srcDoc={draft.html}
                  className="h-[60vh] min-h-96 w-full bg-white"
                />
              </div>
            ),
          },
        ]}
      />
    </article>
  );
}
