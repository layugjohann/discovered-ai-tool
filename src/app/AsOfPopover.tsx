import { useEffect, useId, useRef, useState } from 'react';
import type { IsoDate } from '../core';
import type { AsOf, AsOfChoice } from './asOf';
import { focusRing, textInput } from './buttons';
import { formatDate, isIsoDate } from './dates';

interface Props {
  asOf: AsOf;
  choice: AsOfChoice;
  newestStatusDate: IsoDate | null;
  today: IsoDate;
  onChange: (choice: AsOfChoice) => void;
}

/** The "As of …" chip in the header; opens the three As-of Date choices. */
export default function AsOfPopover({ asOf, choice, newestStatusDate, today, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const pickId = useId();
  const name = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    // Move focus to the chosen option so the keyboard lands inside the popover.
    panel.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // With no dates in the file, "newest" already means today.
  const checked = choice.kind === 'newest' && newestStatusDate === null ? 'today' : choice.kind;
  const radio = 'h-4 w-4 accent-indigo-600';
  const option = 'flex items-start gap-3 rounded-lg px-3 py-2 hover:bg-slate-50';

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 shadow-sm hover:bg-slate-50 ${focusRing}`}
      >
        <span>
          As of <strong className="font-semibold">{formatDate(asOf.date)}</strong>
        </span>
        <span className="sr-only"> ({asOf.why}). Change the As-of Date</span>
        <span aria-hidden="true" className="text-slate-400">
          ▾
        </span>
      </button>
      {open && (
        <div
          ref={panel}
          id={panelId}
          role="dialog"
          aria-label="As-of Date"
          onBlur={(e) => {
            // Keyboard users tabbing out of the popover close it.
            const next = e.relatedTarget as Node | null;
            if (next && !panel.current?.contains(next) && !button.current?.contains(next)) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              close(true);
            }
          }}
          className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
        >
          <p className="px-3 pb-2 text-sm text-slate-600">Days Stuck are counted up to this date.</p>
          <fieldset>
            <legend className="sr-only">Count Days Stuck up to</legend>
            <label className={option}>
              <input
                type="radio"
                name={name}
                className={`mt-0.5 ${radio}`}
                checked={checked === 'newest'}
                disabled={newestStatusDate === null}
                onChange={() => onChange({ kind: 'newest' })}
              />
              <span className="text-sm">
                <span className="block font-medium text-slate-900">Newest Status Date in your file</span>
                <span className="block text-slate-600">
                  {newestStatusDate ? formatDate(newestStatusDate) : 'Your file has no dates'}
                </span>
              </span>
            </label>
            <label className={option}>
              <input
                type="radio"
                name={name}
                className={`mt-0.5 ${radio}`}
                checked={checked === 'today'}
                onChange={() => onChange({ kind: 'today' })}
              />
              <span className="text-sm">
                <span className="block font-medium text-slate-900">Today</span>
                <span className="block text-slate-600">{formatDate(today)}</span>
              </span>
            </label>
            <div className={option}>
              <input
                type="radio"
                name={name}
                aria-label="A date you pick"
                className={`mt-0.5 ${radio}`}
                checked={checked === 'picked'}
                onChange={() => onChange({ kind: 'picked', date: asOf.date })}
              />
              <span className="text-sm">
                <label htmlFor={pickId} className="block font-medium text-slate-900">
                  Pick a date
                </label>
                <input
                  id={pickId}
                  type="date"
                  value={asOf.date}
                  onChange={(e) => {
                    if (isIsoDate(e.target.value)) onChange({ kind: 'picked', date: e.target.value });
                  }}
                  className={`mt-1 ${textInput}`}
                />
              </span>
            </div>
          </fieldset>
          <div className="mt-2 flex justify-end px-3">
            <button type="button" className={`rounded px-2 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50 ${focusRing}`} onClick={() => close(true)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
