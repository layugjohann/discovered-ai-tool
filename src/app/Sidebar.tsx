import { useId, type ReactNode } from 'react';
import { focusRing, textInput } from './buttons';
import { count, initials, plural } from './format';
import { sameView, viewFromValue, viewValue, type View } from './view';

export interface ManagerEntry {
  key: string;
  name: string;
  /** Stuck, Undated and Conflicting Applications. */
  applications: number;
  hasEmail: boolean;
  drafted: boolean;
}

interface Props {
  managers: ManagerEntry[];
  unassigned: number;
  dataCheckKinds: number;
  view: View;
  onSelect: (view: View) => void;
}

/** The workspace's navigation: a sidebar from `md` up, a select above the content below that. */
export default function Sidebar({ managers, unassigned, dataCheckKinds, view, onSelect }: Props) {
  const selectId = useId();
  const item = (target: View, label: string, badge: ReactNode, children: ReactNode, srExtra = '') => {
    const current = sameView(view, target);
    return (
      <li>
        <button
          type="button"
          aria-current={current ? 'page' : undefined}
          onClick={() => onSelect(target)}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${focusRing} ${
            current ? 'bg-white font-medium text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-700 hover:bg-slate-200/60'
          }`}
        >
          {badge}
          <span className="min-w-0 flex-1 truncate">
            {label}
            {srExtra && <span className="sr-only">{srExtra}</span>}
          </span>
          {children}
        </button>
      </li>
    );
  };
  const heading = (text: string) => (
    <h2 className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-500 first:pt-0">{text}</h2>
  );
  const number = (n: number) => <span className="tabular-nums text-slate-500">{count(n)}</span>;
  const managerExtra = (m: ManagerEntry) =>
    `, ${plural(m.applications, 'Application')}${m.hasEmail ? '' : ', no email address yet'}${m.drafted ? ', Drafted' : ''}`;

  return (
    <>
      <div className="border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <label htmlFor={selectId} className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Show
        </label>
        <select
          id={selectId}
          value={viewValue(view)}
          onChange={(e) => onSelect(viewFromValue(e.target.value))}
          className={`mt-1 w-full ${textInput}`}
        >
          <optgroup label="Hiring Managers">
            {managers.map((m) => (
              <option key={m.key} value={`manager:${m.key}`}>
                {m.name} ({count(m.applications)}){m.drafted ? ' ✓ Drafted' : ''}
              </option>
            ))}
          </optgroup>
          <optgroup label="Needs you">
            <option value="unassigned">Unassigned List ({count(unassigned)})</option>
            <option value="data-check">Data Check ({count(dataCheckKinds)})</option>
          </optgroup>
          <optgroup label="Reference">
            <option value="rules">Rules</option>
          </optgroup>
        </select>
      </div>

      <nav
        aria-label="Lists"
        className="hidden w-60 shrink-0 py-6 pl-3 pr-1 md:sticky md:top-0 md:block md:max-h-screen md:self-start md:overflow-y-auto lg:w-72 lg:pl-4"
      >
        {heading('Hiring Managers')}
        {managers.length === 0 ? (
          <p className="px-3 py-2 text-sm text-slate-600">Nobody has a Stuck List as of this date.</p>
        ) : (
          <ul className="space-y-0.5">
            {managers.map((m) =>
              item(
                { kind: 'manager', key: m.key },
                m.name,
                <span aria-hidden="true" className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {initials(m.name)}
                  {!m.hasEmail && (
                    <span
                      title="No email address yet"
                      className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white"
                    />
                  )}
                </span>,
                <>
                  {m.drafted && (
                    <span aria-hidden="true" className="text-xs font-medium text-emerald-700">
                      ✓ Drafted
                    </span>
                  )}
                  <span aria-hidden="true" className="tabular-nums text-slate-500">
                    {count(m.applications)}
                  </span>
                </>,
                managerExtra(m),
              ),
            )}
          </ul>
        )}

        {heading('Needs you')}
        <ul className="space-y-0.5">
          {item(
            { kind: 'unassigned' },
            'Unassigned List',
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-100 text-xs font-semibold text-amber-800">
              ?
            </span>,
            number(unassigned),
          )}
          {item(
            { kind: 'data-check' },
            'Data Check',
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
              !
            </span>,
            number(dataCheckKinds),
          )}
        </ul>

        {heading('Reference')}
        <ul className="space-y-0.5">
          {item(
            { kind: 'rules' },
            'Rules',
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
              ≡
            </span>,
            null,
          )}
        </ul>
      </nav>
    </>
  );
}
