import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { focusRing } from './buttons';

interface Props {
  /** Id of the element explaining the last file's problem, if any. */
  describedBy?: string;
  onFile: (file: File) => void;
}

/** Drag a CSV here, or click / press Enter or Space to choose one. */
export default function DropZone({ describedBy, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const choose = () => input.current?.click();

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose();
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onFile(file);
  };

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-describedby={describedBy}
        onClick={choose}
        onKeyDown={onKeyDown}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors ${focusRing} ${
          dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-indigo-50/40'
        }`}
      >
        <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-full bg-indigo-100 text-2xl text-indigo-700">
          ↑
        </span>
        <span className="mt-4 text-lg font-semibold text-slate-900">Drop your Discovered Export (.csv) here</span>
        <span className="mt-1 text-sm text-slate-600">or click to choose the file</span>
      </div>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        aria-label="Choose a CSV file"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
    </>
  );
}
