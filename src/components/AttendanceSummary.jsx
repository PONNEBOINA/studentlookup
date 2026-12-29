import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { getAttendanceTone } from '../utils/calculations'

function TrendBadge({ trend, delta }) {
  if (!trend || trend === 'Steady') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
        <Minus className="h-3 w-3" />
        Steady ({delta >= 0 ? `+${delta}` : delta}%)
      </span>
    )
  }
  const isUp = trend === 'Improving'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
        isUp
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-rose-200 bg-rose-50 text-rose-700'
      }`}
    >
      {isUp ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {trend} ({delta >= 0 ? `+${delta}` : delta}%)
    </span>
  )
}

function WeeklyTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="font-semibold text-slate-900">
        {d.weekCode ? `${d.weekCode} · ` : ''}{d.range || d.label}
      </div>
      <div className="mt-1 tabular-nums text-slate-700">
        {d.present} / {d.total} working days attended ({d.percentage.toFixed(1)}%)
      </div>
      {typeof d.absent === 'number' && (
        <div className="tabular-nums text-slate-500">
          Missed: {d.absent} {d.absent === 1 ? 'day' : 'days'}
        </div>
      )}
    </div>
  )
}

export default function AttendanceSummary({ student, sectionAverage, printMode = false }) {
  const attendance = student?.attendance
  const tracking = attendance?.dailyTracking || null
  const sessions = attendance?.sessionBreakdown || null

  if (!attendance || (attendance.percentage === null && !tracking)) {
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

  const pct = typeof attendance.percentage === 'number' ? attendance.percentage : null
  const tone = getAttendanceTone(pct ?? 0)
  const monthlyAvg =
    tracking?.monthly?.length > 0
      ? Number(
          (
            tracking.monthly.reduce((sum, m) => sum + m.percentage, 0) / tracking.monthly.length
          ).toFixed(1)
        )
      : null
  const weeklyAvg =
    tracking?.weekly?.length > 0
      ? Number(
          (
            tracking.weekly.reduce((sum, w) => sum + w.percentage, 0) / tracking.weekly.length
          ).toFixed(1)
        )
      : null

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 print-break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Attendance Tracking</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Source subsheet:{' '}
              <span className="font-medium text-slate-700">
                {attendance.sectionTab || student.section || 'Attendance Sheet'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tracking && <TrendBadge trend={tracking.trend} delta={tracking.trendDelta} />}
            {pct !== null && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone.badgeClass}`}
              >
                {tone.label}
              </span>
            )}
          </div>
        </div>

        {/* Summary Metrics: Overall, Monthly Avg, Weekly Avg, Section Avg */}
        <div className="grid grid-cols-2 gap-5 py-5 sm:grid-cols-4">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Overall %
            </div>
            <div className={`mt-1 text-2xl font-semibold tabular-nums ${pct !== null ? tone.textClass : 'text-slate-400'}`}>
              {pct !== null ? `${pct.toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Monthly Average
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
              {monthlyAvg !== null ? `${monthlyAvg.toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Weekly Average
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
              {weeklyAvg !== null ? `${weeklyAvg.toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Section Average
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
              {typeof sectionAverage === 'number' ? `${sectionAverage.toFixed(1)}%` : '—'}
            </div>
          </div>
        </div>

        {pct !== null && (
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>Attendance Progress</span>
              <span className="tabular-nums">Minimum requirement: 75%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${tone.barClass}`}
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Semester 2: Working-Day Attendance + Supporting Morning/Afternoon Breakdown */}
      {sessions && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 print-break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Overall Working-Day Attendance
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                A day is counted as Present if the student attends at least one session (Morning or Afternoon)
              </p>
            </div>
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 tabular-nums">
              {sessions.partialDaysCount} Partial-Day {sessions.partialDaysCount === 1 ? 'Absence' : 'Absences'}
            </span>
          </div>

          {/* Primary Working-Day Metric */}
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Working Days Attended
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {sessions.combined.present}/{sessions.combined.total} working days
                {sessions.combined.percentage !== null && (
                  <span className={`ml-2 text-lg font-semibold ${getAttendanceTone(sessions.combined.percentage).textClass}`}>
                    – {sessions.combined.percentage.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                {sessions.combined.present} Present
              </span>
              <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
                {sessions.combined.absent} Missed
              </span>
            </div>
          </div>

          {/* Supporting Session-wise Details */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">
                  Morning Sessions
                </span>
                <span className="text-xs font-semibold tabular-nums text-blue-900">
                  {sessions.morning.percentage !== null ? `${sessions.morning.percentage.toFixed(1)}%` : '—'}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-medium text-slate-800 tabular-nums">
                Out of <span className="font-semibold">{sessions.morning.total}</span> morning sessions, missed{' '}
                <span className="font-semibold text-rose-700">{sessions.morning.absent}</span>
              </p>
              <div className="mt-1 text-xs tabular-nums text-slate-500">
                {sessions.morning.present} present · {sessions.morning.absent} absent
              </div>
            </div>

            <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                  Afternoon Sessions
                </span>
                <span className="text-xs font-semibold tabular-nums text-indigo-900">
                  {sessions.afternoon.percentage !== null ? `${sessions.afternoon.percentage.toFixed(1)}%` : '—'}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-medium text-slate-800 tabular-nums">
                Out of <span className="font-semibold">{sessions.afternoon.total}</span> afternoon sessions, missed{' '}
                <span className="font-semibold text-rose-700">{sessions.afternoon.absent}</span>
              </p>
              <div className="mt-1 text-xs tabular-nums text-slate-500">
                {sessions.afternoon.present} present · {sessions.afternoon.absent} absent
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Monthly + Weekly Averages & Day-by-Day Trend */}
      {tracking && !printMode && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Weekly Bar Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">Weekly Attendance Trend</h3>
            <p className="mt-0.5 mb-4 text-xs text-slate-500">
              Working days attended per calendar week (Present if at least one session attended)
            </p>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tracking.weekly} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 10 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<WeeklyTooltip />} cursor={{ fill: '#f1f5f9' }} />
                  <Bar dataKey="percentage" radius={[4, 4, 0, 0]} maxBarSize={42}>
                    {tracking.weekly.map((w) => (
                      <Cell key={w.label} fill={w.percentage < 75 ? '#e11d48' : '#2563eb'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">Monthly Attendance</h3>
            <p className="mt-0.5 mb-4 text-xs text-slate-500">
              Working days attended vs total working days (holidays & future dates excluded)
            </p>
            <div className="space-y-3.5">
              {tracking.monthly.map((m) => {
                const mTone = getAttendanceTone(m.percentage)
                const missedDays = typeof m.absent === 'number' ? m.absent : Math.max(0, m.total - m.present)
                return (
                  <div key={m.label} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{m.label}</span>
                      <span className={`font-semibold tabular-nums ${mTone.textClass}`}>
                        {m.present}/{m.total} working days · {m.percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${mTone.barClass}`}
                        style={{ width: `${Math.min(100, Math.max(0, m.percentage))}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-slate-500">
                      <span>{m.present} attended · {missedDays} missed</span>
                      <span>{m.total} total working days</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Day-by-Day Attendance Trend Chips */}
      {tracking?.days?.length > 0 && !printMode && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Day-by-Day Attendance Trend</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Hover over any day to inspect date and status ({tracking.days.length} recorded days)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Present
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-500" />
                Absent
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tracking.days.map((d) => {
              const isPresent = d.status === 'Present'
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.status}`}
                  className={`flex h-9 w-11 flex-col items-center justify-center rounded-md border text-[10px] leading-tight tabular-nums ${
                    isPresent
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  <span className="font-semibold">{isPresent ? 'P' : 'A'}</span>
                  <span className="text-[9px] opacity-80">{d.date.slice(0, 5)}</span>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
