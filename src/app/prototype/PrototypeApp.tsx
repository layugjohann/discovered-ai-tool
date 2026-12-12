// PROTOTYPE — route host. Open /?variant=A&file=sample (dev server only).
import { useState } from 'react';
import { useProtoData } from './data';
import PrototypeSwitcher from './PrototypeSwitcher';
import VariantA, { name as nameA } from './VariantA';
import VariantB, { name as nameB } from './VariantB';
import VariantC, { name as nameC } from './VariantC';

const VARIANTS = [
  { key: 'A', name: nameA },
  { key: 'B', name: nameB },
  { key: 'C', name: nameC },
];

export default function PrototypeApp() {
  const params = new URLSearchParams(location.search);
  const [state, setState] = useState({ variant: params.get('variant') ?? 'A', file: params.get('file') ?? 'sample' });
  const data = useProtoData(state.file);

  const change = (next: { variant?: string; file?: string }) => {
    const s = { ...state, ...next };
    setState(s);
    history.replaceState(null, '', `?variant=${s.variant}&file=${s.file}`);
  };

  return (
    <>
      {!data ? (
        <div className="p-10 text-slate-500">Loading {state.file}…</div>
      ) : (
        <div key={`${state.variant}-${state.file}`}>
          {state.variant === 'A' && <VariantA data={data} />}
          {state.variant === 'B' && <VariantB data={data} />}
          {state.variant === 'C' && <VariantC data={data} />}
        </div>
      )}
      <PrototypeSwitcher variants={VARIANTS} current={state.variant} file={state.file} onChange={change} />
    </>
  );
}
