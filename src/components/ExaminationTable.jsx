import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { ArrowDownRight, ArrowUpRight, Clock, Minus } from 'lucide-react'

function extractMidComparison(entries = []) {
  const mid1Map = new Map()
  const mid2Map = new Map()
  let mid1Total = null
  let mid2Total = null
  let mid1Pct = null
  let mid2Pct = null

  entries.forEach((entry) => {
    const label = String(entry.label || '')
    const lower = label.toLowerCase()
    const isMid1 = /mid\s*(1|i)\b/i.test(label) && !/mid\s*(2|ii)\b/i.test(label)
    const isMid2 = /mid\s*(2|ii)\b/i.test(label)

    if (!isMid1 && !isMid2) return

    const parts = label.split(/[–-]/)
    const subject = parts.length > 1 ? parts.slice(1).join(' ').trim() : label.trim()
    const val = typeof entry.numeric === 'number' ? entry.numeric : null

    if (/\btotal\b/i.test(lower)) {
      if (isMid1) mid1Total = val
      if (isMid2) mid2Total = val
    } else if (/%|percent/i.test(lower)) {
      if (isMid1) mid1Pct = val
      if (isMid2) mid2Pct = val
    } else if (val !== null) {
      if (isMid1) mid1Map.set(subject, val)
      if (isMid2) mid2Map.set(subject, val)
    }
  })

  const subjects = Array.from(new Set([...mid1Map.keys(), ...mid2Map.keys()]))
  const chartData = subjects.map((subject) => {
    const m1 = mid1Map.get(subject) ?? null
    const m2 = mid2Map.get(subject) ?? null
    return {
      subject,
      'Mid I': m1,
      'Mid II': m2,
      delta: m1 !== null && m2 !== null ? Number((m2 - m1).toFixed(1)) : null,
    }
  })

  const totalDelta =
    mid1Total !== null && mid2Total !== null ? Number((mid2Total - mid1Total).toFixed(1)) : null

  return {
    chartData,
    mid1Total,
    mid2Total,
    mid1Pct,
    mid2Pct,
    totalDelta,
    hasComparison: chartData.length > 0 || (mid1Total !== null && mid2Total !== null),
  }
}

function MidTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="font-semibold text-slate-900">{label}</div>
      <div className="mt-1 space-y-0.5 tabular-nums text-slate-700">
        {payload.map((p) => (
          <div key={p.dataKey}>
            {p.dataKey}: <span className="font-semibold">{p.value ?? '—'}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function ExaminationTable({ student, printMode = false }) {
  const marks = student?.marks
  const entries = marks?.entries || []
  const mid = extractMidComparison(entries)

  return (
    <div className="space-y-5">
      {/* Mid-Term Marks Comparison (Mid I vs Mid II) */}
      {mid.hasComparison && !printMode && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Mid-Term Marks Comparison (Mid I vs Mid II)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tracks whether the student&apos;s academic performance is improving or declining
              </p>
            </div>

            {mid.totalDelta !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
                  mid.totalDelta > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : mid.totalDelta < 0
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {mid.totalDelta > 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : mid.totalDelta < 0 ? (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                ) : (
                  <Minus className="h-3.5 w-3.5" />
                )}
                {mid.totalDelta > 0
                  ? `Improving (+${mid.totalDelta})`
                  : mid.totalDelta < 0
                    ? `Declining (${mid.totalDelta})`
                    : 'Steady (0)'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Mid I Total
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {mid.mid1Total ?? '—'}
                {mid.mid1Pct !== null && (
                  <span className="ml-1.5 text-xs font-medium text-slate-500">
                    ({mid.mid1Pct}%)
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 px-4 py-3">
              <div className="text-[11px] font-medium uppercase tracking-wide text-blue-700">
                Mid II Total
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-blue-900">
                {mid.mid2Total ?? '—'}
                {mid.mid2Pct !== null && (
                  <span className="ml-1.5 text-xs font-medium text-blue-700">
                    ({mid.mid2Pct}%)
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Change (Mid II − Mid I)
              </div>
              <div
                className={`mt-1 text-2xl font-semibold tabular-nums ${
                  mid.totalDelta > 0
                    ? 'text-emerald-700'
                    : mid.totalDelta < 0
                      ? 'text-rose-700'
                      : 'text-slate-700'
                }`}
              >
                {mid.totalDelta !== null
                  ? mid.totalDelta > 0
                    ? `+${mid.totalDelta}`
                    : `${mid.totalDelta}`
                  : '—'}
              </div>
            </div>
          </div>

          {mid.chartData.length > 0 && (
            <div className="h-56 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mid.chartData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 11 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<MidTooltip />} cursor={{ fill: '#f1f5f9' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Mid I" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="Mid II" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {/* Semester Marks Placeholder */}
      <section className="rounded-xl border border-dashed border-amber-300 bg-amber-50/40 px-5 py-4 shadow-xs print-break-inside-avoid">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <h3 className="text-sm font-semibold text-amber-900">
              Semester Marks – Sheet Yet to Be Linked
            </h3>
            <p className="mt-0.5 text-xs text-amber-800/80">
              This placeholder is reserved for end-semester results. Once the Semester Marks Google Sheet is linked, subject grades and SGPA will appear here automatically.
            </p>
          </div>
        </div>
      </section>

      {/* Full Marks Table */}
      {!marks || entries.length === 0 ? (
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
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs print-break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">All Examination Marks</h2>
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
      )}
    </div>
  )
}
