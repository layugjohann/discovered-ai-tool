import { useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';

interface Props {
  fileName: string | null;
  problem: { message: string; action?: string } | null;
  onFile: (file: File) => void;
}

/** Drag a CSV here, or click / press Enter to choose one. */
export default function DropZone({ fileName, problem, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const problemId = useId();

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
    <section aria-label="Choose your Export">
      <div
        role="button"
        tabIndex={0}
        aria-describedby={problem ? problemId : undefined}
        onClick={choose}
        onKeyDown={onKeyDown}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`cursor-pointer rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 ${
          dragging ? 'border-sky-500 bg-sky-50' : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        {fileName ? (
          <>
            <p className="font-medium text-slate-800">
              Showing <span className="font-semibold">{fileName}</span>
            </p>
            <p className="mt-1 text-sm text-slate-600">Drop a different file here, or click to choose one.</p>
          </>
        ) : (
          <>
            <p className="font-medium text-slate-800">Drop your Discovered export (.csv) here</p>
            <p className="mt-1 text-sm text-slate-600">or click to choose the file</p>
          </>
        )}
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
      {problem && (
        <div id={problemId} role="alert" className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
          <p>{problem.message}</p>
          {problem.action && <p className="mt-1 text-sm">{problem.action}</p>}
        </div>
      )}
    </section>
  );
}
