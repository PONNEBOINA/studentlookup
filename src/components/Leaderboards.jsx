import { useMemo, useState } from 'react'
import { Award, Search, Trophy } from 'lucide-react'
import { getAttendanceTone } from '../utils/calculations'

function getAcademicScore(student) {
  const entries = student?.marks?.entries || []
  const mid2Total = entries.find((e) => /mid\s*(2|ii).*total/i.test(e.label))?.numeric
  const mid1Total = entries.find((e) => /mid\s*(1|i)\b.*total/i.test(e.label) && !/mid\s*(2|ii)/i.test(e.label))?.numeric
  const mid2Pct = entries.find((e) => /mid\s*(2|ii).*(%|percent)/i.test(e.label))?.numeric
  const mid1Pct = entries.find((e) => /mid\s*(1|i)\b.*(%|percent)/i.test(e.label) && !/mid\s*(2|ii)/i.test(e.label))?.numeric

  const primary = mid2Total ?? mid1Total
  const pct = mid2Pct ?? mid1Pct ?? null
  return {
    mid1Total: mid1Total ?? null,
    mid2Total: mid2Total ?? null,
    primaryScore: primary ?? null,
    pct,
    delta:
      mid1Total !== undefined && mid1Total !== null && mid2Total !== undefined && mid2Total !== null
        ? Number((mid2Total - mid1Total).toFixed(1))
        : null,
  }
}

export default function Leaderboards({ students = [], onSelectStudent }) {
  const [tab, setTab] = useState('attendance') // 'attendance' | 'academic'
  const [sectionFilter, setSectionFilter] = useState('All')
  const [query, setQuery] = useState('')

  const sections = useMemo(() => {
    const set = new Set(students.map((s) => s.section).filter(Boolean))
    return ['All', ...Array.from(set).sort()]
  }, [students])

  const rankedRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = students.filter((s) => {
      if (sectionFilter !== 'All' && s.section !== sectionFilter) return false
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.section.toLowerCase().includes(q)
      )
    })

    if (tab === 'attendance') {
      return filtered
        .filter((s) => typeof s.attendance?.percentage === 'number')
        .sort((a, b) => b.attendance.percentage - a.attendance.percentage)
        .map((student, idx) => ({
          rank: idx + 1,
          student,
          percentage: student.attendance.percentage,
        }))
    }

    return filtered
      .map((student) => ({ student, score: getAcademicScore(student) }))
      .filter((item) => item.score.primaryScore !== null)
      .sort((a, b) => b.score.primaryScore - a.score.primaryScore)
      .map((item, idx) => ({
        rank: idx + 1,
        ...item,
      }))
  }, [students, tab, sectionFilter, query])

  const medalBadge = (rank) => {
    if (rank === 1) return 'bg-amber-100 text-amber-800 border-amber-300'
    if (rank === 2) return 'bg-slate-200 text-slate-800 border-slate-300'
    if (rank === 3) return 'bg-orange-100 text-orange-800 border-orange-300'
    return 'bg-slate-50 text-slate-600 border-slate-200'
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Trophy className="h-4 w-4 text-amber-500" />
              Student Leaderboards
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live rankings derived from Google Sheets · Click any student to open their full profile
            </p>
          </div>

          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setTab('attendance')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'attendance'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              Attendance
            </button>
            <button
              type="button"
              onClick={() => setTab('academic')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'academic'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Academic
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by Roll Number or name..."
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            aria-label="Filter by section"
          >
            {sections.map((sec) => (
              <option key={sec} value={sec}>
                {sec === 'All' ? 'All Sections' : sec}
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-500 tabular-nums">
            {rankedRows.length} ranked
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="table-scroll max-h-[600px] overflow-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {tab === 'attendance' ? (
                <tr>
                  <th className="w-20 px-5 py-3">Rank</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Roll Number</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="w-52 px-5 py-3 text-right">Attendance %</th>
                </tr>
              ) : (
                <tr>
                  <th className="w-20 px-5 py-3">Rank</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Roll Number</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3 text-right">Mid I Total</th>
                  <th className="px-4 py-3 text-right">Mid II Total</th>
                  <th className="px-5 py-3 text-right">Change</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedRows.map((row) => (
                <tr
                  key={row.student.rollNumber}
                  onClick={() => onSelectStudent(row.student)}
                  className="cursor-pointer transition-colors hover:bg-blue-50/40"
                >
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${medalBadge(row.rank)}`}
                    >
                      {row.rank}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{row.student.name}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">
                    {row.student.rollNumber}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{row.student.section || '—'}</td>

                  {tab === 'attendance' ? (
                    <td className="px-5 py-3">
                      {(() => {
                        const tone = getAttendanceTone(row.percentage)
                        return (
                          <div className="flex items-center justify-end gap-3">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${tone.barClass}`}
                                style={{ width: `${Math.min(100, Math.max(0, row.percentage))}%` }}
                              />
                            </div>
                            <span className={`w-12 text-right text-xs font-semibold tabular-nums ${tone.textClass}`}>
                              {row.percentage.toFixed(1)}%
                            </span>
                          </div>
                        )
                      })()}
                    </td>
                  ) : (
                    <>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {row.score.mid1Total ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                        {row.score.mid2Total ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums">
                        {row.score.delta === null ? (
                          <span className="text-slate-400">—</span>
                        ) : row.score.delta > 0 ? (
                          <span className="text-emerald-700">+{row.score.delta}</span>
                        ) : row.score.delta < 0 ? (
                          <span className="text-rose-700">{row.score.delta}</span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
