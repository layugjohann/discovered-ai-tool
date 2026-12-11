import { useId, useState } from 'react';
import { renderEmail, type IsoDate, type StuckList } from '../core';
import { copyText, downloadFile, draftFileName } from './output';
import StuckItems from './StuckItems';

interface Props {
  list: StuckList;
  asOfDate: IsoDate;
  email: string;
  onEmailChange: (email: string) => void;
}

export const buttonClass =
  'rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400';

export default function ManagerCard({ list, asOfDate, email, onEmailChange }: Props) {
  const emailId = useId();
  const warningId = useId();
  // Remembers which text the last copy was for, so the message disappears once the draft changes.
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  const firstName = list.hiringManager.split(' ')[0] || list.hiringManager;
  const blank = email.trim() === '';

  const draft = () => renderEmail(list, { asOfDate, to: blank ? null : email.trim() });

  const download = () => downloadFile(draftFileName(list.hiringManager, asOfDate), draft().eml, 'message/rfc822');

  const copy = async () => {
    const { text } = draft();
    setCopied({ text, ok: await copyText(text) });
  };
  const copyResult = copied && copied.text === draft().text ? copied.ok : null;

  const counts = [
    list.items.length > 0 && `${list.items.length} stuck`,
    list.undated.length > 0 && `${list.undated.length} with no date`,
  ].filter(Boolean);

  return (
    <article aria-label={`Stuck List for ${list.hiringManager}`} className="rounded-lg border border-slate-200 bg-white p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl font-semibold text-slate-900">{list.hiringManager}</h3>
        <p className="text-slate-600">{counts.join(' · ')}</p>
      </header>

      <div className="mt-3">
        <label htmlFor={emailId} className="block text-sm font-medium text-slate-700">
          Email address for {list.hiringManager}
        </label>
        <input
          id={emailId}
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          aria-describedby={blank ? warningId : undefined}
          placeholder="name@company.com"
          className="mt-1 w-full max-w-sm rounded border border-slate-300 px-2 py-1 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        />
        {blank && (
          <p id={warningId} className="mt-1 text-sm text-amber-800">
            No email address yet. Add {firstName}'s address so the draft is ready to send; this browser will remember it.
          </p>
        )}
      </div>

      <div className="mt-3">
        <StuckItems items={list.items} undated={list.undated} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={download}>
          Download email draft
        </button>
        <button type="button" className={buttonClass} onClick={copy}>
          Copy email text
        </button>
        <span role="status" className="text-sm text-slate-600">
          {copyResult === true && 'Copied. Paste it into a new email.'}
          {copyResult === false && "Couldn't copy. Use Download email draft instead."}
        </span>
      </div>
    </article>
  );
}
