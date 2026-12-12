import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { focusRing } from './buttons';

export interface Tab<K extends string> {
  key: K;
  label: string;
  panel: () => ReactNode;
}

interface Props<K extends string> {
  label: string;
  tabs: Tab<K>[];
  selected: K;
  onSelect: (key: K) => void;
}

/** WAI-ARIA tabs: Left/Right/Home/End move between tabs; Tab moves into the panel. */
export default function Tabs<K extends string>({ label, tabs, selected, onSelect }: Props<K>) {
  const id = useId();
  const refs = useRef(new Map<K, HTMLButtonElement>());
  const tabId = (k: K) => `${id}-tab-${k}`;
  const panelId = (k: K) => `${id}-panel-${k}`;

  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.key === selected);
    const next =
      e.key === 'ArrowRight' ? (i + 1) % tabs.length
      : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? tabs.length - 1
      : null;
    if (next === null) return;
    e.preventDefault();
    onSelect(tabs[next].key);
    refs.current.get(tabs[next].key)?.focus();
  };

  const current = tabs.find((t) => t.key === selected) ?? tabs[0];
  return (
    <div>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1 border-b border-slate-200">
        {tabs.map((t) => {
          const active = t.key === current.key;
          return (
            <button
              key={t.key}
              ref={(el) => {
                if (el) refs.current.set(t.key, el);
                else refs.current.delete(t.key);
              }}
              id={tabId(t.key)}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={panelId(t.key)}
              tabIndex={active ? 0 : -1}
              onClick={() => onSelect(t.key)}
              className={`-mb-px rounded-t border-b-2 px-3 py-2 text-sm font-medium ${focusRing} ${
                active ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={panelId(current.key)} aria-labelledby={tabId(current.key)} tabIndex={0} className={`mt-4 rounded ${focusRing}`}>
        {current.panel()}
      </div>
    </div>
  );
}
