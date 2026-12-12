// PROTOTYPE — throwaway. Lives on branch prototype/ui-variants only; never merge to main.
// Question: "What should the Stuck Candidates page look like for a professional first impression?"
// Three variants on the existing route, switchable via ?variant=A|B|C, with real data via ?file=<name>.
import { useEffect, useMemo, useState } from 'react';
import { defaultProfile, evaluate, parseExport, type ParseResult, type Report, type StuckItem } from '../../core';

const fixtures = import.meta.glob('../../core/fixtures/*.csv', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;
const sample = import.meta.glob('../../../docs/samples/sample_export.csv', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;

export const FILE_NAMES = [
  'sample',
  ...Object.keys(fixtures).map((p) => p.split('/').pop()!.replace('.csv', '')),
];

async function loadText(name: string): Promise<string> {
  if (name === 'sample') return Object.values(sample)[0]();
  const key = Object.keys(fixtures).find((p) => p.endsWith(`/${name}.csv`));
  return key ? fixtures[key]() : '';
}

export interface ProtoData {
  fileName: string;
  parsed: ParseResult;
  report: Report;
}

export function useProtoData(name: string): ProtoData | null {
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  useEffect(() => {
    setParsed(null);
    loadText(name).then((text) => setParsed(parseExport(text, defaultProfile)));
  }, [name]);
  return useMemo(() => {
    if (!parsed) return null;
    const asOfDate = parsed.newestStatusDate ?? '2026-11-30';
    return { fileName: `${name}.csv`, parsed, report: evaluate(parsed, defaultProfile, { asOfDate }) };
  }, [parsed, name]);
}

/** "3–6, 9, 12–14": runs of consecutive line numbers collapsed. */
export function lineRanges(rows: number[], max = 12): string {
  const runs: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    let j = i;
    while (j + 1 < rows.length && rows[j + 1] === rows[j] + 1) j++;
    runs.push(i === j ? `${rows[i]}` : `${rows[i]}–${rows[j]}`);
    i = j;
  }
  if (runs.length <= max) return runs.join(', ');
  return `${runs.slice(0, max).join(', ')} … +${runs.length - max} more`;
}

export const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);
export const overBy = (i: StuckItem) => (i.daysStuck ?? 0) - i.thresholdDays;
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
