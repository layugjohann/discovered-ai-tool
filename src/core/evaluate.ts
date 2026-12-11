import { daysBetween } from './isoDate';
import type {
  Application,
  CustomerProfile,
  DataCheckEntry,
  EvaluateOptions,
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

const byName = (a: StuckItem, b: StuckItem) =>
  a.application.candidateName.localeCompare(b.application.candidateName) ||
  a.application.jobTitle.localeCompare(b.application.jobTitle);

const byDaysStuckThenName = (a: StuckItem, b: StuckItem) => (b.daysStuck ?? 0) - (a.daysStuck ?? 0) || byName(a, b);

interface Bucket {
  displayName: string;
  items: StuckItem[];
  undated: StuckItem[];
}

export function evaluate(parsed: ParseResult, profile: CustomerProfile, opts: EvaluateOptions): Report {
  const { asOfDate } = opts;

  const rules = new Map<string, StatusRule>();
  for (const [status, rule] of Object.entries(profile.statuses)) rules.set(normalize(status), rule);

  const overrides = new Map<string, string>();
  for (const [job, manager] of Object.entries(opts.jobManagerOverrides ?? {})) {
    if (manager.trim()) overrides.set(normalize(job), manager.trim());
  }

  const outcomes: Record<Outcome, number> = { stuck: 0, undated: 0, 'on-track': 0, closed: 0, 'unknown-status': 0 };
  const buckets = new Map<string, Bucket>();
  const unassigned: Bucket = { displayName: '', items: [], undated: [] };
  const unknownStatuses = new Map<string, { display: string; apps: Application[] }>();
  const noManagerByJob = new Map<string, { display: string; apps: Application[] }>();
  const futureDated: Application[] = [];

  for (const app of parsed.applications) {
    const hiringManager = app.hiringManager?.trim() || overrides.get(normalize(app.jobTitle)) || null;
    if (hiringManager === null) {
      const key = normalize(app.jobTitle);
      const group = noManagerByJob.get(key) ?? { display: app.jobTitle, apps: [] };
      group.apps.push(app);
      noManagerByJob.set(key, group);
    }

    let daysStuck: number | null = null;
    if (app.statusDate !== null) {
      const days = daysBetween(app.statusDate, asOfDate);
      if (days < 0) futureDated.push(app);
      daysStuck = Math.max(0, days);
    }

    const rule = rules.get(normalize(app.status));
    if (!rule) {
      outcomes['unknown-status']++;
      const key = normalize(app.status);
      const group = unknownStatuses.get(key) ?? { display: app.status, apps: [] };
      group.apps.push(app);
      unknownStatuses.set(key, group);
      continue;
    }
    if (rule.thresholdDays === null) {
      outcomes.closed++;
      continue;
    }
    if (daysStuck !== null && daysStuck <= rule.thresholdDays) {
      outcomes['on-track']++;
      continue;
    }

    const outcome = daysStuck === null ? 'undated' : 'stuck';
    outcomes[outcome]++;
    const item: StuckItem = {
      application: app,
      outcome,
      reason: rule.reason,
      daysStuck,
      thresholdDays: rule.thresholdDays,
      nextAction: rule.nextAction,
    };

    let bucket = unassigned;
    if (hiringManager !== null) {
      const key = normalize(hiringManager);
      bucket = buckets.get(key) ?? { displayName: hiringManager, items: [], undated: [] };
      buckets.set(key, bucket);
    }
    (outcome === 'stuck' ? bucket.items : bucket.undated).push(item);
  }

  const stuckLists: StuckList[] = [...buckets.values()]
    .map((b) => ({
      hiringManager: b.displayName,
      items: b.items.sort(byDaysStuckThenName),
      undated: b.undated.sort(byName),
    }))
    .sort((a, b) => a.hiringManager.localeCompare(b.hiringManager, undefined, { sensitivity: 'base' }));

  return {
    asOfDate,
    stuckLists,
    unassigned: { items: unassigned.items.sort(byDaysStuckThenName), undated: unassigned.undated.sort(byName) },
    outcomes,
    dataCheck: [
      ...parsed.dataCheck,
      ...evaluationChecks(parsed, asOfDate, unknownStatuses, noManagerByJob, futureDated),
    ],
    dataRowCount: parsed.dataRowCount,
  };
}

function evaluationChecks(
  parsed: ParseResult,
  asOfDate: string,
  unknownStatuses: Map<string, { display: string; apps: Application[] }>,
  noManagerByJob: Map<string, { display: string; apps: Application[] }>,
  futureDated: Application[],
): DataCheckEntry[] {
  const entries: DataCheckEntry[] = [];

  for (const { display, apps } of unknownStatuses.values()) {
    entries.push({
      kind: 'unknown-status',
      message: `${plural(apps.length, 'application')} ${apps.length === 1 ? 'has' : 'have'} the status "${display}", which this tool doesn't know.`,
      action: 'Counted, but not put on any Stuck List. Check these by hand.',
      rows: linesOf(apps),
    });
  }

  for (const { display, apps } of noManagerByJob.values()) {
    entries.push({
      kind: 'missing-hiring-manager',
      message: `${plural(apps.length, 'application')} for "${display}" ${apps.length === 1 ? 'has' : 'have'} no Hiring Manager.`,
      action: 'Any that need action are on the Unassigned List for you to pass on.',
      rows: linesOf(apps),
    });
  }

  if (futureDated.length > 0) {
    entries.push({
      kind: 'future-date',
      message: `${plural(futureDated.length, 'application')} ${futureDated.length === 1 ? 'has' : 'have'} a Status Date after the As-of Date (${asOfDate}).`,
      action: 'Treated as 0 days in their current status.',
      rows: linesOf(futureDated),
    });
  }

  if (parsed.newestStatusDate !== null) {
    const age = daysBetween(parsed.newestStatusDate, asOfDate);
    if (age > STALE_EXPORT_DAYS) {
      entries.push({
        kind: 'stale-export',
        message: `The newest Status Date in this Export is ${parsed.newestStatusDate}, ${plural(age, 'day')} before the As-of Date (${asOfDate}). The Export may be out of date.`,
        action: 'Counted Days Stuck up to the As-of Date anyway. Download a fresh Export if this looks wrong.',
        rows: [],
      });
    }
  }

  return entries;
}
