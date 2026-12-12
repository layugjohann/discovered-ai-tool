import type { CustomerProfile } from '../core';

/** A read-only view of the Customer Profile's Statuses, Thresholds and Next Actions. */
export default function RulesPage({ profile }: { profile: CustomerProfile }) {
  return (
    <section aria-label="Rules" className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Rules in use</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          An Application is Stuck when it has stayed in a Status longer than that Status's Threshold. These rules come
          from the Customer Profile.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Threshold</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Reason</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">Next Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Object.entries(profile.statuses).map(([status, rule]) => (
              <tr key={status} className="align-top">
                <th scope="row" className="px-4 py-3 font-medium text-slate-900">{status}</th>
                <td className="whitespace-nowrap px-4 py-3 text-slate-800">
                  {rule.thresholdDays === null
                    ? 'Never (closed)'
                    : `${rule.thresholdDays} ${rule.thresholdDays === 1 ? 'day' : 'days'}`}
                </td>
                <td className="px-4 py-3 text-slate-700">{rule.thresholdDays === null ? '—' : rule.reason}</td>
                <td className="px-4 py-3 text-slate-700">{rule.thresholdDays === null ? '—' : rule.nextAction}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
