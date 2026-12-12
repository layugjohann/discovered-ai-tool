// PROTOTYPE — throwaway floating variant switcher. Dev only.
import { useEffect } from 'react';
import { FILE_NAMES } from './data';

interface Props {
  variants: { key: string; name: string }[];
  current: string;
  file: string;
  onChange: (next: { variant?: string; file?: string }) => void;
}

export default function PrototypeSwitcher({ variants, current, file, onChange }: Props) {
  const idx = Math.max(0, variants.findIndex((v) => v.key === current));
  const go = (d: number) => onChange({ variant: variants[(idx + d + variants.length) % variants.length].key });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full bg-fuchsia-600 px-3 py-2 text-sm text-white shadow-2xl ring-4 ring-fuchsia-300/50">
      <button className="rounded-full px-2 hover:bg-fuchsia-500" onClick={() => go(-1)} aria-label="Previous variant">
        ←
      </button>
      <span className="min-w-56 text-center font-semibold">
        {variants[idx].key} · {variants[idx].name}
      </span>
      <button className="rounded-full px-2 hover:bg-fuchsia-500" onClick={() => go(1)} aria-label="Next variant">
        →
      </button>
      <select
        value={file}
        onChange={(e) => onChange({ file: e.target.value })}
        className="ml-2 rounded-full bg-fuchsia-700 px-2 py-1 text-white"
        aria-label="Fixture"
      >
        {FILE_NAMES.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
    </div>
  );
}
