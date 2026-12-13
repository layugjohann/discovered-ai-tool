/** Test-only: hand-built Applications and ParseResults. Not part of src/core and not exported. */
import type { Application, ParseResult, Report } from '../core/index';

let nextLine = 2;

/** A hand-built Application with fake data, so evaluate/email tests don't depend on the parser. */
export function app(over: Partial<Application> & { candidateName?: string } = {}): Application {
  const candidateName = over.candidateName ?? 'Ada Example';
  const email = over.email === undefined ? `${candidateName.toLowerCase().replace(/\s+/g, '.')}@example.com` : over.email;
  const jobTitle = over.jobTitle ?? 'Plumber';
  const candidateKey = over.candidateKey ?? (email ? email.toLowerCase() : `name:${candidateName.toLowerCase()}`);
  return {
    id: `${candidateKey}|${jobTitle.toLowerCase()}`,
    candidateKey,
    candidateName,
    email,
    jobTitle,
    hiringManager: 'Mike Torres',
    status: 'New candidate',
    statusDate: '2026-11-25',
    assessmentScore: null,
    sourceRows: [nextLine++],
    extra: {},
    conflictingLines: null,
    ...over,
  };
}

export function parsed(applications: Application[], over: Partial<ParseResult> = {}): ParseResult {
  const dates = applications.map((a) => a.statusDate).filter((d): d is string => d !== null).sort();
  return {
    applications,
    dataCheck: [],
    dataRowCount: applications.length,
    unknownColumns: [],
    newestStatusDate: dates.at(-1) ?? null,
    ...over,
  };
}

export const sumOutcomes = (r: Report) => Object.values(r.outcomes).reduce((a, b) => a + b, 0);
