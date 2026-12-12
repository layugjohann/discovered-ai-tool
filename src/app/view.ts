/** Which page of the workspace is on screen. Managers are keyed by their normalized name. */
export type View = { kind: 'manager'; key: string } | { kind: 'unassigned' } | { kind: 'data-check' } | { kind: 'rules' };

export const sameView = (a: View, b: View) =>
  a.kind === b.kind && (a.kind !== 'manager' || (b.kind === 'manager' && a.key === b.key));

/** Used by the narrow-screen select: "manager:dana wu", "unassigned", … */
export const viewValue = (v: View) => (v.kind === 'manager' ? `manager:${v.key}` : v.kind);

export function viewFromValue(value: string): View {
  if (value.startsWith('manager:')) return { kind: 'manager', key: value.slice('manager:'.length) };
  if (value === 'unassigned' || value === 'data-check' || value === 'rules') return { kind: value };
  return { kind: 'rules' };
}
