import { useCallback, useState } from 'react';

// Settings remembered in this browser only (ADR-0001: nothing is shared or sent anywhere).
export const MANAGER_EMAILS_KEY = 'stuck-candidates:manager-emails';
export const JOB_MANAGER_OVERRIDES_KEY = 'stuck-candidates:job-manager-overrides';

/** Lower-cased, trimmed, single-spaced: how names and job titles are compared. */
export const normalizeKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

function read(key: string): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
    }
  } catch {
    // Unreadable or blocked storage: start empty.
  }
  return {};
}

function write(key: string, value: Record<string, string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the setting still works until the page is closed.
  }
}

/** A string → string record kept in localStorage under `key`. */
export function useStoredRecord(key: string) {
  const [record, setRecord] = useState<Record<string, string>>(() => read(key));
  const update = useCallback(
    (change: (current: Record<string, string>) => Record<string, string>) => {
      setRecord((current) => {
        const next = change(current);
        write(key, next);
        return next;
      });
    },
    [key],
  );
  return [record, update] as const;
}
