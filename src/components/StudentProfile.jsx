export default function StudentProfile({ student, compact = false }) {
  if (!student) return null

  const details = [
    { label: 'Roll Number', value: student.rollNumber || '—', numeric: true },
    { label: 'Batch', value: student.batch || '—', numeric: true },
    { label: 'Branch', value: student.branch || '—' },
    { label: 'Section', value: student.section || '—' },
    { label: 'Hostel / Transport', value: student.hostelOrTransport || '—' },
    { label: 'Category', value: student.category || '—' },
    { label: 'Student Mobile', value: student.mobile || '—', numeric: true },
    { label: 'Date of Birth', value: student.dob || '—', numeric: true },
    { label: 'Student Email', value: student.email || '—' },
    { label: 'Father Name', value: student.fatherName || '—' },
    { label: 'Father Phone', value: student.fatherPhone || '—', numeric: true },
  ]

  return (
    <section
      key={student.rollNumber}
      aria-label="Student Profile"
      className="animate-fade-in rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 print-break-inside-avoid"
    >
      <div className="flex flex-col gap-5">
        {/* Identity row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-base font-semibold text-blue-700">
              {student.initials || '?'}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                {student.name}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                {[student.branch, student.section, student.batch].filter(Boolean).join(' · ') ||
                  'Personal Details'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium tabular-nums text-blue-700">
              {student.rollNumber}
            </span>
            {student.section && (
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                {student.section}
              </span>
            )}
          </div>
        </div>

        {/* All Personal Details Grid */}
        <dl
          className={`grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-100 pt-4 sm:grid-cols-3 ${
            compact ? 'lg:grid-cols-4' : 'lg:grid-cols-4'
          }`}
        >
          {details.map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                {item.label}
              </dt>
              <dd
                className={`mt-1 break-words text-sm font-medium text-slate-900 ${
                  item.numeric ? 'tabular-nums' : ''
                }`}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
