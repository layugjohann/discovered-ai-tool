// Matches the Export's header to the Customer Profile's column aliases.
import type { ColumnKey, CustomerProfile } from '../types';
import { fold, headerKey, tidy } from './text';

export interface ColumnMap {
  /** Column position for each field the file has. */
  fields: Partial<Record<ColumnKey, number>>;
  /** Columns kept as-is in Application.extra: key → column position. */
  extras: { key: string; index: number }[];
  /** Header names the profile does not know. */
  unknown: string[];
  /** Fields that more than one column matched: the column used and the ones set aside. */
  clashes: { field: ColumnKey; used: string; others: string[] }[];
  missingRequired: ColumnKey[];
}

export function mapColumns(header: string[], profile: CustomerProfile): ColumnMap {
  // alias → field and the alias's position in that field's list; earlier fields win a shared alias.
  const aliases = new Map<string, { field: ColumnKey; rank: number }>();
  for (const [field, names] of Object.entries(profile.columns) as [ColumnKey, string[]][]) {
    names.forEach((name, rank) => {
      const key = headerKey(name);
      if (key && !aliases.has(key)) aliases.set(key, { field, rank });
    });
  }

  const candidates = new Map<ColumnKey, { index: number; rank: number }[]>();
  const unknownIndexes: number[] = [];
  header.forEach((name, index) => {
    const match = aliases.get(headerKey(name));
    if (!match) {
      unknownIndexes.push(index);
      return;
    }
    const list = candidates.get(match.field) ?? [];
    list.push({ index, rank: match.rank });
    candidates.set(match.field, list);
  });

  const fields: ColumnMap['fields'] = {};
  const setAside: number[] = [];
  const clashes: ColumnMap['clashes'] = [];
  for (const [field, list] of candidates) {
    const sorted = [...list].sort((a, b) => a.rank - b.rank || a.index - b.index);
    fields[field] = sorted[0].index;
    if (sorted.length > 1) {
      const others = sorted.slice(1).map((c) => c.index);
      setAside.push(...others);
      clashes.push({ field, used: displayName(header, sorted[0].index), others: others.map((i) => displayName(header, i)) });
    }
  }

  const extraIndexes = [...unknownIndexes, ...setAside].sort((a, b) => a - b);
  const used = new Set<string>();
  const extras = extraIndexes.map((index) => {
    const base = displayName(header, index);
    let key = base;
    for (let n = 2; used.has(key); n++) key = `${base} (${n})`;
    used.add(key);
    return { key, index };
  });

  return {
    fields,
    extras,
    unknown: unknownIndexes.map((i) => displayName(header, i)),
    clashes,
    missingRequired: profile.requiredColumns.filter((field) => fields[field] === undefined),
  };
}

/** The column's name as written, or "Column N" when its header cell is blank. */
export function displayName(header: string[], index: number): string {
  return tidy(header[index] ?? '') || `Column ${index + 1}`;
}

/** The name the Office Manager knows a field by: the profile's first alias. */
export function fieldLabel(profile: CustomerProfile, field: ColumnKey): string {
  return profile.columns[field]?.[0] ?? field;
}

/**
 * Keys for values beyond the last heading: "Column N" by position, made unique against every
 * heading (real or blank) and every key already in use, ignoring case and spacing.
 */
export function surplusKeys(header: string[], extras: ColumnMap['extras'], cellCount: number): string[] {
  const taken = new Set([...header.map((_, i) => fold(displayName(header, i))), ...extras.map((e) => fold(e.key))]);
  const keys: string[] = [];
  for (let index = header.length; index < cellCount; index++) {
    const base = `Column ${index + 1}`;
    let key = base;
    for (let n = 2; taken.has(fold(key)); n++) key = `${base} (${n})`;
    taken.add(fold(key));
    keys.push(key);
  }
  return keys;
}
