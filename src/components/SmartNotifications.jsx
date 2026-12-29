import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, List, RefreshCw, Search, X } from 'lucide-react'

function pickRandomIndex(length, excludeIdx) {
  if (length <= 1) return 0
  let next = Math.floor(Math.random() * length)
  let guard = 0
  while (next === excludeIdx && guard < 10) {
    next = Math.floor(Math.random() * length)
    guard += 1
  }
  return next
}

function parseDateSortKey(dateStr = '') {
  const m = String(dateStr).trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/)
  if (!m) return 0
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  return year * 10000 + Number(m[2]) * 100 + Number(m[1])
}

function getTodayKey() {
  const now = new Date()
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
}

export default function SmartNotifications({ notifications = [], onSelectRoll }) {
  const availableDates = useMemo(() => {
    const unique = Array.from(new Set(notifications.map((n) => n.date).filter(Boolean)))
    return unique.sort((a, b) => parseDateSortKey(b) - parseDateSortKey(a))
  }, [notifications])

  const todayKey = getTodayKey()
  const todayDateLabel = useMemo(
    () => availableDates.find((d) => parseDateSortKey(d) === todayKey) || null,
    [availableDates, todayKey]
  )

  // Banner always shows today's alerts (falls back to latest available date if none today)
  const bannerDate = todayDateLabel || availableDates[0] || null
  const bannerNotifications = useMemo(
    () => (bannerDate ? notifications.filter((n) => n.date === bannerDate) : notifications),
    [notifications, bannerDate]
  )

  const [currentIdx, setCurrentIdx] = useState(0)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sessionFilter, setSessionFilter] = useState('All')
  const [sectionFilter, setSectionFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState(bannerDate || 'All')

  useEffect(() => {
    setDateFilter(bannerDate || 'All')
    setCurrentIdx(0)
  }, [bannerDate])

  useEffect(() => {
    if (bannerNotifications.length <= 1 || isModalOpen) return undefined
    const timer = setInterval(() => {
      setCurrentIdx((prev) => pickRandomIndex(bannerNotifications.length, prev))
    }, 9000)
    return () => clearInterval(timer)
  }, [bannerNotifications.length, isModalOpen])

  const sections = useMemo(() => {
    const set = new Set(notifications.map((n) => n.section).filter(Boolean))
    return ['All', ...Array.from(set).sort()]
  }, [notifications])

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notifications.filter((item) => {
      if (dateFilter !== 'All' && item.date !== dateFilter) return false
      if (sessionFilter !== 'All' && item.missedSession !== sessionFilter) return false
      if (sectionFilter !== 'All' && item.section !== sectionFilter) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.rollNumber.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.date.toLowerCase().includes(q)
      )
    })
  }, [notifications, query, dateFilter, sessionFilter, sectionFilter])

  if (!notifications || notifications.length === 0) return null

  const alert = bannerNotifications[currentIdx] || bannerNotifications[0]
  const isAfternoonMissed = alert.missedSession === 'Afternoon'
  const isTodayBanner = Boolean(todayDateLabel && bannerDate === todayDateLabel)

  const handleOpenStudent = (rollNumber) => {
    setIsModalOpen(false)
    onSelectRoll?.(rollNumber)
  }

  return (
    <>
      <section
        aria-label="Smart Attendance Notifications"
        className="animate-fade-in rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 shadow-xs sm:px-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-white text-amber-600">
              <AlertTriangle className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                  Smart Attendance Alert
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    isAfternoonMissed
                      ? 'border-orange-200 bg-orange-100 text-orange-800'
                      : 'border-rose-200 bg-rose-100 text-rose-800'
                  }`}
                >
                  Missed {alert.missedSession}
                </span>
                <span className="text-[11px] text-amber-700/80 tabular-nums">
                  {isTodayBanner ? `Today (${bannerDate})` : bannerDate} · {bannerNotifications.length} partial-day
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-slate-800 sm:text-sm">
                {alert.message}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={() => handleOpenStudent(alert.rollNumber)}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100/60"
            >
              View Student
            </button>
            {bannerNotifications.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setCurrentIdx((prev) => pickRandomIndex(bannerNotifications.length, prev))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100/60"
                title="Show another alert from today"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Next</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-700"
            >
              <List className="h-3 w-3" />
              <span>View All</span>
            </button>
          </div>
        </div>
      </section>

      {/* Full Partial-Day Absence List Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="All Partial-Day Absences"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="animate-fade-in flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Partial-Day Absences (Semester 2)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  Showing {filteredList.length} of {notifications.length} records where a student missed Morning or Afternoon
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                aria-label="Close list"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, roll number, section, or date..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none tabular-nums"
              >
                <option value="All">All Dates</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {d === todayDateLabel ? `${d} (Today)` : d}
                  </option>
                ))}
              </select>

              <select
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                aria-label="Filter by missed session"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="All">All Sessions</option>
                <option value="Morning">Missed Morning</option>
                <option value="Afternoon">Missed Afternoon</option>
              </select>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                aria-label="Filter by section"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                {sections.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec === 'All' ? 'All Sections' : sec}
                  </option>
                ))}
              </select>
            </div>

            {/* Table */}
            <div className="table-scroll flex-1 overflow-auto">
              {filteredList.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-slate-500">
                  No partial-day absence records match your filter.
                </div>
              ) : (
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Roll Number</th>
                      <th className="px-4 py-2.5">Section</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Missed Session</th>
                      <th className="px-5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredList.map((item) => (
                      <tr key={item.id} className="hover:bg-amber-50/40">
                        <td className="px-5 py-2.5 font-medium text-slate-900">{item.name}</td>
                        <td className="px-4 py-2.5 tabular-nums text-slate-600">{item.rollNumber}</td>
                        <td className="px-4 py-2.5 text-slate-600">{item.section}</td>
                        <td className="px-4 py-2.5 tabular-nums text-slate-600">{item.date}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              item.missedSession === 'Afternoon'
                                ? 'border-orange-200 bg-orange-50 text-orange-800'
                                : 'border-rose-200 bg-rose-50 text-rose-800'
                            }`}
                          >
                            Missed {item.missedSession}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenStudent(item.rollNumber)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
