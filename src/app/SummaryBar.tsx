import type { Report } from '../core';

export default function SummaryBar({ report }: { report: Report }) {
  const applications = Object.values(report.outcomes).reduce((a, b) => a + b, 0);
  const figures: [string, number][] = [
    ['rows read', report.dataRowCount],
    ['Applications', applications],
    ['stuck', report.outcomes.stuck],
    ['no date', report.outcomes.undated],
    ['managers', report.stuckLists.length],
    ['problems found', report.dataCheck.length],
  ];
  return (
    <section aria-label="Summary" className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <dl className="grid grid-cols-3 gap-3 text-center md:grid-cols-6">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="text-2xl font-semibold text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
