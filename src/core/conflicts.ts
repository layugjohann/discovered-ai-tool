// Shared by parse and evaluate: who sees a Conflicting Application, and how the Data Check says so.
import type { ConflictingLine } from './types';

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** The first sentence of a Conflicting Application's Next Action. Not customer-specific. */
export const CHECK_IN_DISCOVERED = 'Check the current Status in Discovered.';

/**
 * Every distinct Hiring Manager named on a Conflicting Application's lines, in the order they first
 * appear in the Export (first line number). Lines with no Hiring Manager add no one.
 */
export function managersOnLines(lines: ConflictingLine[]): string[] {
  const seen = new Map<string, { name: string; first: number }>();
  for (const line of lines) {
    if (!line.hiringManager?.trim()) continue;
    const key = normalize(line.hiringManager);
    const first = Math.min(...line.lines);
    const known = seen.get(key);
    if (!known || first < known.first) seen.set(key, { name: line.hiringManager.trim(), first });
  }
  return [...seen.values()].sort((a, b) => a.first - b.first).map((m) => m.name);
}

/** "It's on Mike Torres's list to check.", "…Mike Torres's and Dana Wu's lists…", "…the Unassigned List…". */
export function whereItIs(managers: string[]): string {
  if (managers.length === 0) return "It's on the Unassigned List to check.";
  const names = managers.map((m) => `${m}'s`);
  const joined = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `It's on ${joined} ${managers.length === 1 ? 'list' : 'lists'} to check.`;
}

/** The start of every conflicting-rows action for a Conflicting Application. */
export const DID_NOT_CHOOSE = "We didn't choose between them.";
