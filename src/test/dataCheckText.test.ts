import { describe, expect, it } from 'vitest';
import { lineList } from '../core/parse/text';
import { expectLineWording, lineLists } from './dataCheckText';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('lineLists', () => {
  it('reads short line lists', () => {
    expect(lineLists('We kept "Offer Sent" from line 7; lines 5 and 47 differ; lines 2, 3 and 4 too.')).toEqual([
      { shown: [7], more: 0 },
      { shown: [5, 47], more: 0 },
      { shown: [2, 3, 4], more: 0 },
    ]);
  });

  it('reads the truncated form, so the count is not taken for a line number', () => {
    expect(lineLists('lines 2, 3, … and 5 more')).toEqual([{ shown: [2, 3], more: 5 }]);
    expect(lineLists('lines 2, 3 and 5 more')).toEqual([{ shown: [2, 3], more: 5 }]);
    expect(lineLists(`On ${lineList(range(2, 30))}.`)).toEqual([{ shown: range(2, 21), more: 9 }]);
  });
});

describe('expectLineWording', () => {
  const entry = (message: string, rows: number[]) => ({ kind: 'blank-row' as const, message, action: 'We skipped them.', rows });

  it('catches a message that repeats a long list of its own lines', () => {
    const rows = range(2, 30);
    expect(() => expectLineWording([entry(`Empty: ${lineList(rows)}.`, rows)])).toThrow(/repeats its own lines/);
  });

  it('allows a long list that names only some of the lines', () => {
    const rows = range(2, 40);
    expect(() => expectLineWording([entry(`Some: ${lineList(range(2, 30))}.`, rows)])).not.toThrow();
  });
});
