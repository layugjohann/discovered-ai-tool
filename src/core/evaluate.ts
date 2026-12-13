import { CHECK_IN_DISCOVERED, DID_NOT_CHOOSE, managersOnLines, whereItIs } from './conflicts';
import { daysBetween } from './isoDate';
import { displayDate } from './parse/dates';
import type {
  Application,
  ConflictItem,
  CustomerProfile,
  DataCheckEntry,
  EvaluateOptions,
  IsoDate,
  Outcome,
  ParseResult,
  Report,
  StatusRule,
  StuckItem,
  StuckList,
} from './types';

/** An Export older than this (newest Status Date vs As-of Date) gets a stale-export Data Check entry. */
const STALE_EXPORT_DAYS = 7;

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const linesOf = (apps: Application[]) => [...new Set(apps.flatMap((a) => a.sourceRows))].sort((a, b) => a - b);

const byName = (a: { application: Application }, b: { application: Application }) =>
  a.application.candidateName.localeCompare(b.application.candidateName) ||
  a.application.jobTitle.localeCompare(b.application.jobTitle);

const byDaysStuckThenName = (a: StuckItem, b: StuckItem) => (b.daysStuck ?? 0) - (a.daysStuck ?? 0) || byName(a, b);

interface Bucket {
  displayName: string;
  items: StuckItem[];
  undated: StuckItem[];
  conflicting: ConflictItem[];
}

/** Applications grouped by a normalized key, remembering the first-seen spelling. */
type Groups = Map<string, { display: string; apps: Application[] }>;

function addToGroup(groups: Groups, display: string, app: Application): void {
  const key = normalize(display);
  const group = groups.get(key) ?? { display, apps: [] };
  group.apps.push(app);
  groups.set(key, group);
}

type Classified =
  | { outcome: 'unknown-status' | 'closed' | 'on-track' }
  | { outcome: 'stuck' | 'undated'; item: StuckItem };

/** Days Stuck for an Application: null when undated, never below 0. */
function daysStuckOf(app: Application, asOfDate: IsoDate): number | null {
  return app.statusDate === null ? null : Math.max(0, daysBetween(app.statusDate, asOfDate));
}

/** Apply the Status's rule to one Application. */
function classify(app: Application, rule: StatusRule | undefined, daysStuck: number | null): Classified {
  if (!rule) return { outcome: 'unknown-status' };
  if (rule.thresholdDays === null) return { outcome: 'closed' };
  if (daysStuck !== null && daysStuck <= rule.thresholdDays) return { outcome: 'on-track' };
  const outcome = daysStuck === null ? 'undated' : 'stuck';
  return {
    outcome,
    item: {
      application: app,
      outcome,
      reason: rule.reason,
      daysStuck,
      thresholdDays: rule.thresholdDays,
      nextAction: rule.nextAction,
    },
  };
}

/** The Export's Hiring Manager, else the override for the job, else null. */
function hiringManagerOf(app: Application, overrides: Map<string, string>): string | null {
  return app.hiringManager?.trim() || overrides.get(normalize(app.jobTitle)) || null;
}

/**
 * Who sees a Conflicting Application: every distinct Hiring Manager on its lines, else the override
 * for the job; [] means the Unassigned List.
 */
function conflictManagersOf(app: Application, overrides: Map<string, string>): string[] {
  const named = managersOnLines(app.conflictingLines ?? []);
  if (named.length > 0) return named;
  const override = overrides.get(normalize(app.jobTitle));
  return override ? [override] : [];
}

/** "Check the current Status in Discovered." plus the ifConflicting sentence of each distinct Status, in line order. */
function conflictNextAction(app: Application, rules: Map<string, StatusRule>): string {
  const byLine = [...(app.conflictingLines ?? [])].sort((a, b) => Math.min(...a.lines) - Math.min(...b.lines));
  const sentences: string[] = [];
  for (const line of byLine) {
    const sentence = rules.get(normalize(line.status))?.ifConflicting?.trim();
    if (sentence && !sentences.includes(sentence)) sentences.push(sentence);
  }
  return [CHECK_IN_DISCOVERED, ...sentences].join(' ');
}

function bucketFor(buckets: Map<string, Bucket>, unassigned: Bucket, hiringManager: string | null): Bucket {
  if (hiringManager === null) return unassigned;
  const key = normalize(hiringManager);
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { displayName: hiringManager, items: [], undated: [], conflicting: [] };
    buckets.set(key, bucket);
  }
  return bucket;
}

function normalizedMap(record: Record<string, string> | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const [job, manager] of Object.entries(record ?? {})) {
    if (manager.trim()) map.set(normalize(job), manager.trim());
  }
  return map;
}

export function evaluate(parsed: ParseResult, profile: CustomerProfile, opts: EvaluateOptions): Report {
  const { asOfDate } = opts;

  const rules = new Map<string, StatusRule>();
  for (const [status, rule] of Object.entries(profile.statuses)) rules.set(normalize(status), rule);
  const overrides = normalizedMap(opts.jobManagerOverrides);

  const outcomes: Record<Outcome, number> = { stuck: 0, undated: 0, 'on-track': 0, closed: 0, 'unknown-status': 0, conflicting: 0 };
  const buckets = new Map<string, Bucket>();
  const unassigned: Bucket = { displayName: '', items: [], undated: [], conflicting: [] };
  /** Where each Conflicting Application went, keyed by its lines, to say so in its conflicting-rows entry. */
  const conflictBuckets = new Map<string, Bucket[]>();
  const unknownStatuses: Groups = new Map();
  const noManagerByJob: Groups = new Map();
  const futureDated: Application[] = [];

  for (const app of parsed.applications) {
    if (app.conflictingLines !== null) {
      // Judged before any rule: never Stuck, Undated, on track or Closed.
      outcomes.conflicting++;
      const managers = conflictManagersOf(app, overrides);
      if (managers.length === 0) addToGroup(noManagerByJob, app.jobTitle, app);
      if (app.statusDate !== null && daysBetween(app.statusDate, asOfDate) < 0) futureDated.push(app);
      const item: ConflictItem = { application: app, nextAction: conflictNextAction(app, rules) };
      const targets = managers.length ? managers.map((m) => bucketFor(buckets, unassigned, m)) : [unassigned];
      const places = [...new Set(targets)];
      for (const bucket of places) bucket.conflicting.push(item);
      conflictBuckets.set(linesKey(app.sourceRows), places.filter((b) => b !== unassigned));
      continue;
    }
    const hiringManager = hiringManagerOf(app, overrides);
    if (hiringManager === null) addToGroup(noManagerByJob, app.jobTitle, app);
    if (app.statusDate !== null && daysBetween(app.statusDate, asOfDate) < 0) futureDated.push(app);

    const result = classify(app, rules.get(normalize(app.status)), daysStuckOf(app, asOfDate));
    outcomes[result.outcome]++;
    if (result.outcome === 'unknown-status') addToGroup(unknownStatuses, app.status, app);
    if ('item' in result) {
      const bucket = bucketFor(buckets, unassigned, hiringManager);
      (result.outcome === 'stuck' ? bucket.items : bucket.undated).push(result.item);
    }
  }

  // Name each manager as their Stuck List does, so the Data Check and the list agree on the spelling.
  const conflictPlaces = new Map([...conflictBuckets].map(([key, places]) => [key, places.map((b) => b.displayName)]));
  const stuckLists: StuckList[] = [...buckets.values()]
    .map((b) => ({
      hiringManager: b.displayName,
      items: b.items.sort(byDaysStuckThenName),
      undated: b.undated.sort(byName),
      conflicting: b.conflicting.sort(byName),
    }))
    .sort((a, b) => a.hiringManager.localeCompare(b.hiringManager, undefined, { sensitivity: 'base' }));

  return {
    asOfDate,
    stuckLists,
    unassigned: {
      items: unassigned.items.sort(byDaysStuckThenName),
      undated: unassigned.undated.sort(byName),
      conflicting: unassigned.conflicting.sort(byName),
    },
    outcomes,
    dataCheck: [
      ...parsed.dataCheck.map((entry) => withPlace(entry, conflictPlaces)),
      ...evaluationChecks(parsed, asOfDate, unknownStatuses, noManagerByJob, futureDated),
    ],
    dataRowCount: parsed.dataRowCount,
  };
}

const linesKey = (lines: number[]) => [...lines].sort((a, b) => a - b).join(',');

/**
 * Parse names the Hiring Managers on a Conflicting Application's lines; only evaluate knows the
 * jobManagerOverrides, so it rewrites where the Application went.
 */
function withPlace(entry: DataCheckEntry, places: Map<string, string[]>): DataCheckEntry {
  if (entry.kind !== 'conflicting-rows' || !entry.action.startsWith(DID_NOT_CHOOSE)) return entry;
  const managers = places.get(linesKey(entry.rows));
  if (!managers) return entry;
  const rest = entry.action.slice(DID_NOT_CHOOSE.length).replace(/^ It's on .*? to check\./, '');
  const action = `${DID_NOT_CHOOSE} ${whereItIs(managers)}${rest}`;
  return action === entry.action ? entry : { ...entry, action };
}

function evaluationChecks(
  parsed: ParseResult,
  asOfDate: IsoDate,
  unknownStatuses: Groups,
  noManagerByJob: Groups,
  futureDated: Application[],
): DataCheckEntry[] {
  const entries: DataCheckEntry[] = [];

  for (const { display, apps } of unknownStatuses.values()) {
    const blank = display.trim() === '';
    entries.push({
      kind: blank ? 'missing-status' : 'unknown-status',
      message: blank
        ? `${plural(apps.length, 'Application')} ${apps.length === 1 ? 'has' : 'have'} no Status.`
        : `${plural(apps.length, 'Application')} ${apps.length === 1 ? 'has' : 'have'} the Status "${display}", which this tool doesn't know.`,
      action: 'Counted, but not put on any Stuck List. Check these by hand.',
      rows: linesOf(apps),
    });
  }

  for (const { display, apps } of noManagerByJob.values()) {
    entries.push({
      kind: 'missing-hiring-manager',
      message: `${plural(apps.length, 'Application')} for "${display}" ${apps.length === 1 ? 'has' : 'have'} no Hiring Manager.`,
      action: 'Any that need action are on the Unassigned List for you to pass on.',
      rows: linesOf(apps),
    });
  }

  if (futureDated.length > 0) {
    entries.push({
      kind: 'future-date',
      message: `${plural(futureDated.length, 'Application')} ${futureDated.length === 1 ? 'has' : 'have'} a Status Date after the As-of Date (${displayDate(asOfDate)}).`,
      action: 'Treated as 0 days in their current Status.',
      rows: linesOf(futureDated),
    });
  }

  if (parsed.newestStatusDate !== null) {
    const age = daysBetween(parsed.newestStatusDate, asOfDate);
    if (age > STALE_EXPORT_DAYS) {
      entries.push({
        kind: 'stale-export',
        message: `The newest Status Date in this Export is ${displayDate(parsed.newestStatusDate)}, ${plural(age, 'day')} before the As-of Date (${displayDate(asOfDate)}). The Export may be out of date.`,
        action: 'Counted Days Stuck up to the As-of Date anyway. Download a fresh Export if this looks wrong.',
        rows: [],
      });
    }
  }

  return entries;
}
