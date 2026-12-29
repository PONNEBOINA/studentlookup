export default function ExaminationTable({ student, printMode = false }) {
  const marks = student?.marks
  const entries = marks?.entries || []

  if (!marks || entries.length === 0) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center shadow-xs print-break-inside-avoid">
        <h2 className="text-base font-semibold text-slate-900">Examination Marks Not Available</h2>
        <p className="mt-1 text-sm text-slate-500">
          No marks record was found in the Google Marks Sheet for Roll Number{' '}
          <span className="font-medium tabular-nums text-slate-700">
            {student?.rollNumber || '—'}
          </span>
          .
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs print-break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Examination Results</h2>
          {!printMode && (
            <p className="mt-0.5 text-xs text-slate-500">
              Fetched directly from the Google Marks Sheet · Read-only
            </p>
          )}
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
          Roll Number:{' '}
          <span className="font-semibold tabular-nums text-slate-900">
            {student.rollNumber}
          </span>
        </div>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3 sm:px-6">Subject / Field</th>
              <th className="px-5 py-3 text-right sm:px-6">Score / Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <tr key={entry.label} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-medium text-slate-900 sm:px-6">{entry.label}</td>
                <td className="px-5 py-3 text-right tabular-nums text-slate-800 sm:px-6">
                  {entry.value !== null && entry.value !== undefined && entry.value !== ''
                    ? entry.value
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
