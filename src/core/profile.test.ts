import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import { defaultProfile } from './index';

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

function sampleStatuses(): string[] {
  const csv = readFileSync(resolve(__dirname, '../../docs/samples/sample_export.csv'), 'utf8');
  const { data } = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true });
  return [...new Set(data.map((row) => row['Status']?.trim() ?? '').filter(Boolean))];
}

describe('default Customer Profile', () => {
  it('covers every Status in the sample Export', () => {
    const known = new Set(Object.keys(defaultProfile.statuses).map(normalize));
    const statuses = sampleStatuses();
    expect(statuses.length).toBeGreaterThan(0);
    for (const status of statuses) {
      expect(known, `Status "${status}" missing from profile`).toContain(normalize(status));
    }
  });

  it('gives every Status a non-empty reason and Next Action', () => {
    for (const [status, rule] of Object.entries(defaultProfile.statuses)) {
      expect(rule.reason.trim(), `${status} reason`).not.toBe('');
      expect(rule.nextAction.trim(), `${status} nextAction`).not.toBe('');
    }
  });

  it('treats Rejected as a Closed Status', () => {
    expect(defaultProfile.statuses['Rejected'].thresholdDays).toBeNull();
  });
});
