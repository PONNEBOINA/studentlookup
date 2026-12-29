import { getAttendanceTone } from '../utils/calculations'

export default function AttendanceSummary({ student, sectionAverage }) {
  const attendance = student?.attendance

  if (!attendance || attendance.percentage === null || attendance.percentage === undefined) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Attendance Record Not Available</h2>
        <p className="mt-1 text-sm text-slate-500">
          No attendance percentage was found in the Google Attendance Sheet for Roll Number{' '}
          <span className="font-medium tabular-nums text-slate-700">
            {student?.rollNumber || '—'}
          </span>
          . Missing records are never fabricated.
        </p>
      </section>
    )
  }

  const tone = getAttendanceTone(attendance.percentage)
  const hasCounts =
    attendance.conducted !== null || attendance.attended !== null || attendance.absent !== null

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 print-break-inside-avoid">
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Student Attendance</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Source subsheet:{' '}
            <span className="font-medium text-slate-700">
              {attendance.sectionTab || student.section || 'Attendance Sheet'}
            </span>
          </p>
        </div>
        <span
          className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone.badgeClass}`}
        >
          {tone.label}
        </span>
      </div>

      <div className={`grid grid-cols-1 gap-6 py-5 ${hasCounts ? 'sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Attendance Percentage
          </div>
          <div className={`mt-1.5 text-3xl font-semibold tracking-tight tabular-nums ${tone.textClass}`}>
            {attendance.percentage.toFixed(1)}%
          </div>
        </div>

        {hasCounts ? (
          <>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Classes Conducted
              </div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                {attendance.conducted ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Classes Attended
              </div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-emerald-700">
                {attendance.attended ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Classes Absent
              </div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-rose-700">
                {attendance.absent ?? '—'}
              </div>
            </div>
          </>
        ) : (
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Section Average
            </div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
              {typeof sectionAverage === 'number' ? `${sectionAverage.toFixed(1)}%` : '—'}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 pt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
          <span>Attendance Progress</span>
          <span className="tabular-nums">Minimum requirement: 75%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${tone.barClass}`}
            style={{ width: `${Math.min(100, Math.max(0, attendance.percentage))}%` }}
          />
        </div>
      </div>
    </section>
  )
}
