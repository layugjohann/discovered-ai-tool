import type { CustomerProfile } from '../core';

/** A read-only view of the Customer Profile's Statuses, Thresholds and Next Actions. */
export default function RulesInUse({ profile }: { profile: CustomerProfile }) {
  return (
    <details className="rounded-lg border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer text-xl font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
        Rules in use
      </summary>
      <p className="mt-2 text-slate-600">
        An Application is stuck when it has stayed in a Status longer than the days below.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-200 text-slate-700">
              <th scope="col" className="py-2 pr-4">Status</th>
              <th scope="col" className="py-2 pr-4">Stuck after</th>
              <th scope="col" className="py-2 pr-4">Reason</th>
              <th scope="col" className="py-2">Next Action</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(profile.statuses).map(([status, rule]) => (
              <tr key={status} className="border-b border-slate-100 align-top">
                <th scope="row" className="py-2 pr-4 font-medium text-slate-900">{status}</th>
                <td className="py-2 pr-4 text-slate-800">
                  {rule.thresholdDays === null
                    ? 'Never (closed)'
                    : `${rule.thresholdDays} ${rule.thresholdDays === 1 ? 'day' : 'days'}`}
                </td>
                <td className="py-2 pr-4 text-slate-800">{rule.thresholdDays === null ? '—' : rule.reason}</td>
                <td className="py-2 text-slate-800">{rule.thresholdDays === null ? '—' : rule.nextAction}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
