import { ArrowLeft, Printer } from 'lucide-react'
import StudentSearch from '../components/StudentSearch'
import StudentProfile from '../components/StudentProfile'
import AttendanceSummary from '../components/AttendanceSummary'
import ExaminationTable from '../components/ExaminationTable'
import HeadcountOverview from '../components/HeadcountOverview'
import Leaderboards from '../components/Leaderboards'
import { filterStudents } from '../services/studentService'

function EmptyStudentState({ onOpenSearch }) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <h2 className="text-base font-semibold text-slate-900">Select a student record</h2>
      <p className="mt-1 text-sm text-slate-500">
        Search using a Roll Number to view personal details, attendance percentage, and examination marks.
      </p>
      <button
        type="button"
        onClick={onOpenSearch}
        className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#0f1e36] px-4 text-sm font-medium text-white hover:bg-[#162a4a]"
      >
        Go to Student Search
      </button>
    </div>
  )
}

export default function StudentDetails({
  mode,
  student,
  allStudents = [],
  meta,
  sectionSummary = [],
  dailyHeadcount = [],
  sem2Dashboard = null,
  searchQuery,
  onSearchQueryChange,
  onSearch,
  onClearSearch,
  searchError,
  onSelectStudent,
  onExitParentView,
  onOpenSearch,
}) {
  const sectionRow = student
    ? sectionSummary.find((s) => s.sectionName === student.section)
    : null
  const sectionAverage = sectionRow ? sectionRow.averageAttendance : null

  // Formal Parent Presentation Mode (Read-Only Printable Report)
  if (mode === 'parent') {
    if (!student) {
      return <EmptyStudentState onOpenSearch={onExitParentView} />
    }

    const reportDate = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })

    return (
      <div className="min-h-screen bg-slate-100 px-4 py-6 sm:px-6 lg:py-8 print:bg-white print:p-0">
        <div className="mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={onExitParentView}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Portal</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f1e36] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#162a4a]"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Download PDF</span>
          </button>
        </div>

        <article className="print-report mx-auto max-w-5xl space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <header className="flex flex-col justify-between gap-4 border-b-2 border-[#0f1e36] pb-5 sm:flex-row sm:items-end">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[#0f1e36] text-sm font-bold tracking-wider text-white">
                MRU
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  MRU – Student Academic Performance Report
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Read-only report synced from official Google Sheets
                </p>
              </div>
            </div>
            <div className="text-left text-xs text-slate-500 sm:text-right">
              Report Date: <span className="font-medium text-slate-800">{reportDate}</span>
            </div>
          </header>

          <StudentProfile student={student} compact />
          <AttendanceSummary student={student} sectionAverage={sectionAverage} />
          <ExaminationTable student={student} printMode />

          <footer className="border-t border-slate-200 pt-6 print-break-inside-avoid">
            <div className="grid grid-cols-1 gap-8 text-xs text-slate-600 sm:grid-cols-3">
              <div>
                <div className="mb-8 h-px bg-slate-300" />
                <div className="font-semibold text-slate-800">Faculty Advisor</div>
              </div>
              <div>
                <div className="mb-8 h-px bg-slate-300" />
                <div className="font-semibold text-slate-800">Parent / Guardian</div>
                <div className="text-slate-500">{student.fatherName || '—'}</div>
              </div>
              <div>
                <div className="mb-8 h-px bg-slate-300" />
                <div className="font-semibold text-slate-800">Head of Department</div>
                <div className="text-slate-500">{student.branch || '—'}</div>
              </div>
            </div>
          </footer>
        </article>
      </div>
    )
  }

  // Student Search Directory
  if (mode === 'search') {
    const filtered = filterStudents(allStudents, searchQuery)

    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">Search Student</h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-500">
            Search by Roll Number, name, branch, or section across all synced Google Sheet records.
          </p>
          <StudentSearch
            value={searchQuery}
            onChange={onSearchQueryChange}
            onSearch={onSearch}
            onClear={onClearSearch}
            errorMessage={searchError}
            placeholder="Search using Roll Number"
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold text-slate-900">Student Directory</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {filtered.length} of {allStudents.length} students
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No students match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="table-scroll overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3 sm:px-6">Student Name</th>
                    <th className="px-4 py-3">Roll Number</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Section</th>
                    <th className="px-4 py-3 text-right">Attendance %</th>
                    <th className="px-5 py-3 text-right sm:px-6">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((item) => {
                    const isSelected = student?.rollNumber === item.rollNumber
                    const pct = item.attendance?.percentage
                    return (
                      <tr
                        key={item.rollNumber}
                        className={isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/60'}
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
                              {item.initials}
                            </div>
                            <div className="font-medium text-slate-900">{item.name}</div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-slate-700">
                          {item.rollNumber}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{item.branch || '—'}</td>
                        <td className="px-4 py-3.5 text-slate-600">{item.section || '—'}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-slate-800">
                          {typeof pct === 'number' ? `${pct.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right sm:px-6">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(item)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                              isSelected
                                ? 'border border-blue-200 bg-blue-100 text-blue-800'
                                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'View Record'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    )
  }

  // Real Section-wise Headcount
  if (mode === 'headcount') {
    return (
      <HeadcountOverview
        meta={meta}
        sectionSummary={sectionSummary}
        dailyHeadcount={dailyHeadcount}
        sem2Dashboard={sem2Dashboard}
      />
    )
  }

  // Attendance & Academic Leaderboards
  if (mode === 'leaderboards') {
    return <Leaderboards students={allStudents} onSelectStudent={onSelectStudent} />
  }

  if (!student) {
    return <EmptyStudentState onOpenSearch={onOpenSearch} />
  }

  if (mode === 'attendance') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <StudentProfile student={student} compact />
        <AttendanceSummary student={student} sectionAverage={sectionAverage} />
      </div>
    )
  }

  if (mode === 'examinations') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <StudentProfile student={student} compact />
        <ExaminationTable student={student} />
      </div>
    )
  }

  if (mode === 'events') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <StudentProfile student={student} compact />
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">No Events Sheet Connected</h2>
          <p className="mt-1 text-sm text-slate-500">
            All dummy event records have been removed. Connect an Events Google Sheet in the backend if you would like to display live activities here.
          </p>
        </section>
      </div>
    )
  }

  return null
}
