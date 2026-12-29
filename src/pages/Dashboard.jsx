import { ArrowRight, CalendarCheck, FileSpreadsheet, Users } from 'lucide-react'
import StudentSearch from '../components/StudentSearch'
import StudentProfile from '../components/StudentProfile'
import SmartNotifications from '../components/SmartNotifications'
import { getAttendanceTone } from '../utils/calculations'

export default function Dashboard({
  searchQuery,
  onSearchQueryChange,
  onSearch,
  onClearSearch,
  searchError,
  student,
  meta,
  partialDayNotifications = [],
  onSelectNotificationRoll,
  onNavigate,
}) {
  const attendancePct =
    student?.attendance && typeof student.attendance.percentage === 'number'
      ? student.attendance.percentage
      : null
  const attendanceTone = getAttendanceTone(attendancePct ?? 0)
  const marksCount =
    student?.marks?.entries?.filter((e) => e.value !== null && e.value !== '').length ?? 0

  const summaryCards = [
    {
      label: 'Attendance %',
      value: attendancePct !== null ? `${attendancePct.toFixed(1)}%` : '—',
      subtext: student
        ? attendancePct !== null
          ? `Source: ${student.attendance.sectionTab || student.section || 'Attendance Sheet'}`
          : 'No attendance record found for this Roll Number'
        : 'Select a student to view',
      valueClass: attendancePct !== null ? attendanceTone.textClass : 'text-slate-400',
      accentBar: 'from-emerald-500 to-teal-500',
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      linkClass: 'text-emerald-700 hover:text-emerald-800',
      icon: CalendarCheck,
      actionLabel: 'View attendance',
      target: 'attendance',
    },
    {
      label: 'Marks Fields Loaded',
      value: student ? (marksCount > 0 ? `${marksCount}` : '—') : '—',
      subtext: student
        ? marksCount > 0
          ? 'Real scores matched from Marks Sheet'
          : 'No marks record found for this Roll Number'
        : 'Select a student to view',
      valueClass: marksCount > 0 ? 'text-slate-900' : 'text-slate-400',
      accentBar: 'from-indigo-500 to-blue-500',
      iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
      linkClass: 'text-indigo-700 hover:text-indigo-800',
      icon: FileSpreadsheet,
      actionLabel: 'View results',
      target: 'examinations',
    },
    {
      label: 'Section / Total Students',
      value: student?.section || (meta?.totalStudents ? `${meta.totalStudents}` : '—'),
      subtext: meta?.totalStudents
        ? `${meta.totalStudents} total students synced from Google Sheets`
        : 'Waiting for Google Sheets sync',
      valueClass: student || meta?.totalStudents ? 'text-slate-900' : 'text-slate-400',
      accentBar: 'from-blue-500 to-sky-500',
      iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
      linkClass: 'text-blue-700 hover:text-blue-800',
      icon: Users,
      actionLabel: 'View headcount',
      target: 'headcount',
    },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Smart Attendance Notifications (Semester 2 partial-day absences only) */}
      {partialDayNotifications.length > 0 && (
        <SmartNotifications
          notifications={partialDayNotifications}
          onSelectRoll={onSelectNotificationRoll}
        />
      )}

      {/* Compact Roll Number Search */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:px-5 sm:py-4">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Find Student Record</h2>
          <p className="text-xs text-slate-500">
            Search by unique <span className="font-medium text-slate-700">Roll Number</span>
          </p>
        </div>

        <StudentSearch
          value={searchQuery}
          onChange={onSearchQueryChange}
          onSearch={onSearch}
          onClear={onClearSearch}
          errorMessage={searchError}
          placeholder="Search using Roll Number"
        />
      </section>

      {/* Three Clean Summary Cards with Subtle Color Accents */}
      <section
        aria-label="Student Summary Metrics"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {summaryCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="card-interactive relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
            >
              <span
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.accentBar}`}
                aria-hidden="true"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {card.label}
                  </div>
                  <div
                    className={`mt-1.5 text-3xl font-semibold tracking-tight tabular-nums ${card.valueClass}`}
                  >
                    {card.value}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{card.subtext}</p>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${card.iconBg}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              {student && (
                <button
                  type="button"
                  onClick={() => onNavigate(card.target)}
                  className={`mt-3.5 inline-flex w-fit items-center gap-1 text-xs font-medium transition-colors ${card.linkClass}`}
                >
                  <span>{card.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )
        })}
      </section>

      {/* Student Personal Details Profile */}
      {student ? (
        <StudentProfile student={student} compact />
      ) : (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">No student selected</p>
          <p className="mt-1 text-xs text-slate-500">
            Search using a Roll Number above, or open{' '}
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="font-medium text-blue-700 hover:underline"
            >
              Student Search
            </button>{' '}
            to browse all synced records.
          </p>
        </section>
      )}
    </div>
  )
}
