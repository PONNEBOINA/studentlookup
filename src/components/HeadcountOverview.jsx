import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { getAttendanceTone } from '../utils/calculations'

function DailyTrendTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const data = payload[0].payload
  const isUp = data.delta > 0
  const isDown = data.delta < 0
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="font-semibold text-slate-900">{data.date}</div>
      <div className="mt-1 space-y-0.5 text-slate-600 tabular-nums">
        <div>
          Present:{' '}
          <span className="font-semibold text-slate-900">
            {data.present} / {data.totalStrength}
          </span>{' '}
          ({data.percentage.toFixed(1)}%)
        </div>
        <div>Absent: {data.absent}</div>
        {!data.isFirstDay && (
          <div
            className={
              isUp
                ? 'font-medium text-emerald-700'
                : isDown
                  ? 'font-medium text-rose-700'
                  : 'text-slate-500'
            }
          >
            vs prev day: {isUp ? `+${data.delta}` : data.delta}
          </div>
        )}
      </div>
    </div>
  )
}

function DeltaPill({ delta, isFirstDay }) {
  if (isFirstDay || delta === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
        <Minus className="h-3 w-3" />
        0 vs prev
      </span>
    )
  }
  const isUp = delta > 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        isUp
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-rose-200 bg-rose-50 text-rose-700'
      }`}
    >
      {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {isUp ? `+${delta}` : delta} vs prev
    </span>
  )
}

function SectionTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const data = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="font-semibold text-slate-900">{data.sectionName}</div>
      {data.branch && <div className="text-[11px] text-slate-400">{data.branch}</div>}
      <div className="mt-1 space-y-0.5 text-slate-600 tabular-nums">
        <div>Total Students: {data.totalStudents}</div>
        <div>
          Avg Attendance:{' '}
          <span className="font-semibold text-slate-900">
            {data.averageAttendance !== null ? `${data.averageAttendance.toFixed(1)}%` : '—'}
          </span>
        </div>
        <div>With Record: {data.withAttendance}</div>
        {data.missingAttendance > 0 && <div>Missing: {data.missingAttendance}</div>}
      </div>
    </div>
  )
}

export default function HeadcountOverview({
  meta,
  sectionSummary = [],
  dailyHeadcount = [],
  sem2Dashboard = null,
}) {
  const [sortMode, setSortMode] = useState('high') // 'high' | 'low' | 'size'
  const [selectedDayIdx, setSelectedDayIdx] = useState(null)

  const activeIdx =
    selectedDayIdx !== null && dailyHeadcount[selectedDayIdx]
      ? selectedDayIdx
      : dailyHeadcount.length - 1
  const todayRecord = dailyHeadcount.length > 0 ? dailyHeadcount[activeIdx] : null
  const yesterdayRecord = activeIdx > 0 ? dailyHeadcount[activeIdx - 1] : null

  const renderTrendDot = (props) => {
    const { cx, cy, index, payload } = props
    if (cx === undefined || cy === undefined || !payload) return null
    const isSelected = index === activeIdx
    const fill =
      payload.isFirstDay || payload.delta === 0
        ? '#2563eb'
        : payload.delta > 0
          ? '#059669'
          : '#e11d48'
    return (
      <circle
        key={payload.date}
        cx={cx}
        cy={cy}
        r={isSelected ? 5.5 : 3}
        fill={fill}
        stroke="#ffffff"
        strokeWidth={isSelected ? 2 : 1.5}
        className="cursor-pointer"
      />
    )
  }

  const chartData = useMemo(
    () =>
      sectionSummary
        .filter((s) => typeof s.averageAttendance === 'number')
        .sort((a, b) => b.averageAttendance - a.averageAttendance),
    [sectionSummary]
  )

  const tableRows = useMemo(() => {
    const copy = [...sectionSummary]
    if (sortMode === 'high') {
      return copy.sort((a, b) => (b.averageAttendance ?? -1) - (a.averageAttendance ?? -1))
    }
    if (sortMode === 'low') {
      return copy.sort((a, b) => (a.averageAttendance ?? 999) - (b.averageAttendance ?? 999))
    }
    return copy.sort((a, b) => b.totalStudents - a.totalStudents)
  }, [sectionSummary, sortMode])

  if (!meta || sectionSummary.length === 0) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <h2 className="text-base font-semibold text-slate-900">No section data available</h2>
        <p className="mt-1 text-sm text-slate-500">
          Connect your Google Sheets to view real section-wise headcount and attendance averages.
        </p>
      </div>
    )
  }

  const highest = chartData[0] || null
  const lowest = chartData[chartData.length - 1] || null
  const overallTone = getAttendanceTone(meta.overallAverageAttendance ?? 0)

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Semester 2 Attendance_Dashboard Modules (Module 1, Module 2, Section & Branch Overall/Headcount) */}
      {sem2Dashboard && (
        <div className="space-y-5">
          {/* Module 1 — Overall Analysis */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Module 1 — Overall Analysis (Attendance_Dashboard)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Live summary pulled directly from your Semester 2 Attendance_Dashboard subsheet
                </p>
              </div>
              {sem2Dashboard.selectedDate && (
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 tabular-nums">
                  Sheet Date: {sem2Dashboard.selectedDate}
                </span>
              )}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Object.entries(sem2Dashboard.overall || {}).map(([label, value]) => (
                <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Module 2 — Date-Selection Headcount (Section-wise & Branch-wise) */}
          {(sem2Dashboard.sectionHeadcount?.length > 0 || sem2Dashboard.branchHeadcount?.length > 0) && (
            <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                <h2 className="text-base font-semibold text-slate-900">
                  Module 2 — Date-Selection Headcount {sem2Dashboard.selectedDate ? `(${sem2Dashboard.selectedDate})` : ''}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Section-wise and Branch-wise headcount from Attendance_Dashboard
                </p>
              </div>

              {sem2Dashboard.sectionHeadcount?.length > 0 && (
                <div className="table-scroll overflow-x-auto border-b border-slate-100">
                  <div className="bg-slate-50/60 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-6">
                    Section-wise Headcount
                  </div>
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-2.5 sm:px-6">Section</th>
                        <th className="px-3 py-2.5 text-right">Strength</th>
                        <th className="px-3 py-2.5 text-right">Morning P</th>
                        <th className="px-3 py-2.5 text-right">Morning A</th>
                        <th className="px-3 py-2.5 text-right">Morning %</th>
                        <th className="px-3 py-2.5 text-right">Afternoon P</th>
                        <th className="px-5 py-2.5 text-right sm:px-6">Afternoon %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sem2Dashboard.sectionHeadcount.map((row) => (
                        <tr
                          key={row.name}
                          className={row.name.toLowerCase() === 'total' ? 'bg-slate-50 font-semibold text-slate-900' : 'hover:bg-slate-50/60'}
                        >
                          <td className="px-5 py-2.5 sm:px-6">{row.name}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{row.totalStrength}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">{row.morningPresent}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{row.morningAbsent}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{row.morningPct}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{row.afternoonPresent}</td>
                          <td className="px-5 py-2.5 text-right tabular-nums sm:px-6">{row.afternoonPct}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sem2Dashboard.branchHeadcount?.length > 0 && (
                <div className="table-scroll overflow-x-auto">
                  <div className="bg-slate-50/60 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-6">
                    Branch-wise Headcount
                  </div>
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-2.5 sm:px-6">Branch</th>
                        <th className="px-3 py-2.5 text-right">Strength</th>
                        <th className="px-3 py-2.5 text-right">Morning P</th>
                        <th className="px-3 py-2.5 text-right">Morning A</th>
                        <th className="px-3 py-2.5 text-right">Morning %</th>
                        <th className="px-3 py-2.5 text-right">Afternoon P</th>
                        <th className="px-5 py-2.5 text-right sm:px-6">Afternoon %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sem2Dashboard.branchHeadcount.map((row) => (
                        <tr
                          key={row.name}
                          className={row.name.toLowerCase() === 'total' ? 'bg-slate-50 font-semibold text-slate-900' : 'hover:bg-slate-50/60'}
                        >
                          <td className="px-5 py-2.5 sm:px-6">{row.name}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{row.totalStrength}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">{row.morningPresent}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{row.morningAbsent}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{row.morningPct}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{row.afternoonPresent}</td>
                          <td className="px-5 py-2.5 text-right tabular-nums sm:px-6">{row.afternoonPct}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Section-wise & Branch-wise Overall */}
          {(sem2Dashboard.sectionOverall?.length > 0 || sem2Dashboard.branchOverall?.length > 0) && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {sem2Dashboard.sectionOverall?.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
                  <div className="border-b border-slate-100 px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-slate-900">Section-wise Overall</h3>
                  </div>
                  <div className="table-scroll overflow-x-auto">
                    <table className="w-full min-w-[400px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <th className="px-4 py-2.5">Section</th>
                          <th className="px-3 py-2.5 text-right">Strength</th>
                          <th className="px-3 py-2.5 text-right">Morning %</th>
                          <th className="px-3 py-2.5 text-right">Afternoon %</th>
                          <th className="px-4 py-2.5 text-right">Overall %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sem2Dashboard.sectionOverall.map((row) => (
                          <tr
                            key={row.name}
                            className={row.name.toLowerCase() === 'total' ? 'bg-slate-50 font-semibold text-slate-900' : 'hover:bg-slate-50/60'}
                          >
                            <td className="px-4 py-2">{row.name}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.strength}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.morningPct}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.afternoonPct}</td>
                            <td className="px-4 py-2 text-right font-semibold tabular-nums">{row.overallPct}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {sem2Dashboard.branchOverall?.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
                  <div className="border-b border-slate-100 px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-slate-900">Branch-wise Overall</h3>
                  </div>
                  <div className="table-scroll overflow-x-auto">
                    <table className="w-full min-w-[400px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <th className="px-4 py-2.5">Branch</th>
                          <th className="px-3 py-2.5 text-right">Strength</th>
                          <th className="px-3 py-2.5 text-right">Morning %</th>
                          <th className="px-3 py-2.5 text-right">Afternoon %</th>
                          <th className="px-4 py-2.5 text-right">Overall %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sem2Dashboard.branchOverall.map((row) => (
                          <tr
                            key={row.name}
                            className={row.name.toLowerCase() === 'total' ? 'bg-slate-50 font-semibold text-slate-900' : 'hover:bg-slate-50/60'}
                          >
                            <td className="px-4 py-2">{row.name}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.strength}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.morningPct}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.afternoonPct}</td>
                            <td className="px-4 py-2 text-right font-semibold tabular-nums">{row.overallPct}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* 0. Daily Headcount (Today / Yesterday / Stock-rate Trend) */}
      {todayRecord && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Daily Headcount Trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Live daily turnout out of {todayRecord.totalStrength} total students (from Morning Attendance sheet)
              </p>
            </div>
            <select
              value={activeIdx}
              onChange={(e) => setSelectedDayIdx(Number(e.target.value))}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              aria-label="Select attendance date"
            >
              {dailyHeadcount.map((d, idx) => (
                <option key={d.date} value={idx}>
                  {d.date} {idx === dailyHeadcount.length - 1 ? '(Latest)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-3">
            <div className="sm:border-r sm:border-slate-100 sm:pr-4">
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {activeIdx === dailyHeadcount.length - 1 ? "Today's Count" : 'Selected Day'} ({todayRecord.date})
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                  {todayRecord.present}
                </span>
                <span className="text-xs font-medium tabular-nums text-slate-500">
                  / {todayRecord.totalStrength} ({todayRecord.percentage.toFixed(1)}%)
                </span>
              </div>
              <div className="mt-1.5">
                <DeltaPill delta={todayRecord.delta} isFirstDay={todayRecord.isFirstDay} />
              </div>
            </div>

            <div className="sm:border-r sm:border-slate-100 sm:px-4">
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {yesterdayRecord ? `Previous Day (${yesterdayRecord.date})` : 'Previous Day'}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                  {yesterdayRecord ? yesterdayRecord.present : '—'}
                </span>
                {yesterdayRecord && (
                  <span className="text-xs font-medium tabular-nums text-slate-500">
                    / {yesterdayRecord.totalStrength} ({yesterdayRecord.percentage.toFixed(1)}%)
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {yesterdayRecord ? `${yesterdayRecord.absent} absent` : 'No earlier day in sheet'}
              </p>
            </div>

            <div className="sm:pl-4">
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Absent ({todayRecord.date})
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight tabular-nums text-rose-700">
                  {todayRecord.absent}
                </span>
                <span className="text-xs font-medium tabular-nums text-slate-500">
                  ({(100 - todayRecord.percentage).toFixed(1)}%)
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Click any point on the graph to compare days
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dailyHeadcount}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  onClick={(state) => {
                    if (state && typeof state.activeTooltipIndex === 'number') {
                      setSelectedDayIdx(state.activeTooltipIndex)
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="liveHeadcountFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#475569', fontSize: 10 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[0, todayRecord.totalStrength]}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine
                    y={Math.round(todayRecord.totalStrength / 2)}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                  />
                  <Tooltip content={<DailyTrendTooltip />} />
                  <Area
                    type="linear"
                    dataKey="present"
                    stroke="#1d4ed8"
                    strokeWidth={2}
                    fill="url(#liveHeadcountFill)"
                    dot={renderTrendDot}
                    activeDot={{ r: 5.5, stroke: '#1d4ed8', strokeWidth: 2, fill: '#ffffff' }}
                    className="cursor-pointer"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* 1. Summary Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-semibold text-slate-900">Section-wise Headcount</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Calculated directly from your Student Details and Attendance Google Sheets
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 py-5 sm:grid-cols-3">
          <div className="sm:border-r sm:border-slate-100 sm:pr-5">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Students
            </div>
            <div className="mt-1.5 text-3xl font-semibold tracking-tight tabular-nums text-slate-900">
              {meta.totalStudents}
            </div>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Across {sectionSummary.length} sections
            </p>
          </div>

          <div className="sm:border-r sm:border-slate-100 sm:px-5">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Overall Avg Attendance
            </div>
            <div
              className={`mt-1.5 text-3xl font-semibold tracking-tight tabular-nums ${
                meta.overallAverageAttendance !== null ? overallTone.textClass : 'text-slate-400'
              }`}
            >
              {meta.overallAverageAttendance !== null
                ? `${meta.overallAverageAttendance.toFixed(1)}%`
                : '—'}
            </div>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {meta.withAttendance} matched · {meta.missingAttendance} missing
            </p>
          </div>

          <div className="sm:pl-5">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Attendance Range
            </div>
            <div className="mt-2 space-y-1.5 text-xs tabular-nums">
              {highest && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Highest</span>
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    {highest.sectionName} · {highest.averageAttendance.toFixed(1)}%
                  </span>
                </div>
              )}
              {lowest && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Lowest</span>
                  <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                    {lowest.sectionName} · {lowest.averageAttendance.toFixed(1)}%
                  </span>
                </div>
              )}
              {!highest && <div className="text-slate-400">No attendance percentages loaded yet.</div>}
            </div>
          </div>
        </div>

        {/* Section-wise Attendance Bar Chart */}
        {chartData.length > 0 && (
          <div className="border-t border-slate-100 pt-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Average Attendance % by Section
            </h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="sectionName"
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<SectionTooltip />} cursor={{ fill: '#f1f5f9' }} />
                  <Bar dataKey="averageAttendance" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {chartData.map((entry, idx) => {
                      const fill =
                        idx < 2
                          ? '#1d4ed8'
                          : idx >= chartData.length - 2
                            ? '#e11d48'
                            : '#60a5fa'
                      return <Cell key={entry.sectionName} fill={fill} />
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* 2. Section Breakdown Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <h2 className="text-base font-semibold text-slate-900">Section Breakdown</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'high', label: 'Highest Avg' },
              { id: 'low', label: 'Lowest Avg' },
              { id: 'size', label: 'Total Students' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setSortMode(option.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  sortMode === option.id
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3 sm:px-6">Section</th>
                <th className="px-4 py-3 text-right">Total Students</th>
                <th className="px-4 py-3 text-right">Matched</th>
                <th className="px-4 py-3 text-right">Missing</th>
                <th className="w-56 px-5 py-3 sm:px-6">Avg Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableRows.map((row) => {
                const hasAvg = typeof row.averageAttendance === 'number'
                const tone = getAttendanceTone(hasAvg ? row.averageAttendance : 0)
                return (
                  <tr key={row.sectionName} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 sm:px-6">
                      <div className="font-medium text-slate-900">{row.sectionName}</div>
                      {row.branch && <div className="text-xs text-slate-400">{row.branch}</div>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {row.totalStudents}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                      {row.withAttendance}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                      {row.missingAttendance}
                    </td>
                    <td className="px-5 py-3 sm:px-6">
                      {hasAvg ? (
                        <div className="flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ease-out ${tone.barClass}`}
                              style={{ width: `${Math.min(100, Math.max(0, row.averageAttendance))}%` }}
                            />
                          </div>
                          <span
                            className={`w-12 text-right text-xs font-semibold tabular-nums ${tone.textClass}`}
                          >
                            {row.averageAttendance.toFixed(1)}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No record</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
