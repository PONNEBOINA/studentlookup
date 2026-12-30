/**
 * Flexible, read-only parsers and validators for the three Google Sheets:
 *  1. Student Personal Details (primary key: Roll Number)
 *  2. Student Attendance (multiple section-wise subsheets)
 *  3. Student Marks (matched strictly by Roll Number / unique ID)
 *
 * Missing or invalid values are always preserved as `null` — never fabricated.
 */

export function normalizeHeader(header = '') {
  return String(header)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function normalizeRollNumber(value = '') {
  return String(value ?? '')
    .trim()
    .toUpperCase()
}

function cleanText(value) {
  if (value === null || value === undefined) return ''
  const str = String(value).trim()
  return str === '-' || str === 'N/A' || str === 'n/a' ? '' : str
}

function parseNumberOrNull(value) {
  if (value === null || value === undefined) return null
  const str = String(value).trim().replace(/%/g, '').replace(/,/g, '')
  if (!str || str === '-' || str.toLowerCase() === 'na' || str.toLowerCase() === 'n/a') {
    return null
  }
  const num = Number(str)
  return Number.isFinite(num) ? num : null
}

function getInitials(name = '') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function findColumnIndex(headers, aliases) {
  const normalized = headers.map(normalizeHeader)
  for (const alias of aliases) {
    const idx = normalized.indexOf(normalizeHeader(alias))
    if (idx !== -1) return idx
  }
  for (const alias of aliases) {
    const target = normalizeHeader(alias)
    const idx = normalized.findIndex((h) => h.includes(target))
    if (idx !== -1) return idx
  }
  return -1
}

function detectHeaderRow(rows, requiredAliases) {
  const limit = Math.min(rows.length, 10)
  for (let i = 0; i < limit; i += 1) {
    const row = rows[i] || []
    if (findColumnIndex(row, requiredAliases) !== -1) {
      return i
    }
  }
  return 0
}

/**
 * 1. Parse Student Personal Details Sheet
 * Required fields: Roll Number, Student Name, Batch, Hostel/Transportation, Branch,
 * Student Section, Category, Student Mobile Number, Date of Birth, Student Email,
 * Father Name, Father Phone.
 */
export function parseStudentsSheet(rows = []) {
  if (!rows.length) {
    return { students: [], duplicateCount: 0 }
  }

  const rollAliases = ['roll number', 'roll no', 'rollnumber', 'roll', 'student id', 'ht no', 'hall ticket']
  const headerIdx = detectHeaderRow(rows, rollAliases)
  const headers = rows[headerIdx] || []

  const cols = {
    rollNumber: findColumnIndex(headers, rollAliases),
    name: findColumnIndex(headers, ['student name', 'name', 'full name']),
    batch: findColumnIndex(headers, ['batch', 'academic year', 'year']),
    hostelOrTransport: findColumnIndex(headers, ['hostel transportation', 'hostel transport', 'hostel', 'transportation', 'commute', 'day scholar']),
    branch: findColumnIndex(headers, ['branch', 'department', 'dept', 'program']),
    section: findColumnIndex(headers, ['student section', 'section', 'sec']),
    category: findColumnIndex(headers, ['category', 'reservation', 'caste category']),
    mobile: findColumnIndex(headers, ['student mobile number', 'mobile number', 'student mobile', 'phone', 'contact']),
    dob: findColumnIndex(headers, ['date of birth', 'dob', 'birth date']),
    email: findColumnIndex(headers, ['student email', 'email', 'email id', 'mail']),
    fatherName: findColumnIndex(headers, ['father name', 'fathers name', 'guardian name', 'parent name']),
    fatherPhone: findColumnIndex(headers, ['father phone', 'father mobile', 'father contact', 'parent phone', 'guardian phone']),
  }

  const byRoll = new Map()
  let duplicateCount = 0

  for (let i = headerIdx + 1; i < rows.length; i += 1) {
    const row = rows[i] || []
    const rollNumber = cols.rollNumber !== -1 ? normalizeRollNumber(row[cols.rollNumber]) : ''
    if (!rollNumber) continue

    if (byRoll.has(rollNumber)) {
      duplicateCount += 1
      continue
    }

    const name = cols.name !== -1 ? cleanText(row[cols.name]) : ''
    const branch = cols.branch !== -1 ? cleanText(row[cols.branch]) : ''
    const section = cols.section !== -1 ? cleanText(row[cols.section]) : ''

    byRoll.set(rollNumber, {
      rollNumber,
      name: name || rollNumber,
      initials: getInitials(name || rollNumber),
      batch: cols.batch !== -1 ? cleanText(row[cols.batch]) : '',
      hostelOrTransport: cols.hostelOrTransport !== -1 ? cleanText(row[cols.hostelOrTransport]) : '',
      branch,
      section,
      category: cols.category !== -1 ? cleanText(row[cols.category]) : '',
      mobile: cols.mobile !== -1 ? cleanText(row[cols.mobile]) : '',
      dob: cols.dob !== -1 ? cleanText(row[cols.dob]) : '',
      email: cols.email !== -1 ? cleanText(row[cols.email]) : '',
      fatherName: cols.fatherName !== -1 ? cleanText(row[cols.fatherName]) : '',
      fatherPhone: cols.fatherPhone !== -1 ? cleanText(row[cols.fatherPhone]) : '',
    })
  }

  return {
    students: Array.from(byRoll.values()),
    duplicateCount,
  }
}

/**
 * 2. Parse Attendance Subsheet (section-wise percentage records).
 * Returns a map keyed by normalized Roll Number -> { rollNumber, percentage, attended, conducted, absent, sectionTab }.
 */
export function parseAttendanceTab(tabName, rows = []) {
  const records = []
  if (!rows.length) return records

  const rollAliases = ['roll number', 'roll no', 'rollnumber', 'roll', 'student id', 'ht no', 'hall ticket']
  const headerIdx = detectHeaderRow(rows, rollAliases)
  const headers = rows[headerIdx] || []

  const cols = {
    rollNumber: findColumnIndex(headers, rollAliases),
    percentage: findColumnIndex(headers, ['attendance percentage', 'attendance %', 'total %', 'overall %', 'percentage', 'percent', 'att %', 'pct']),
    attended: findColumnIndex(headers, ['classes attended', 'attended', 'present', 'total present']),
    conducted: findColumnIndex(headers, ['classes conducted', 'conducted', 'total classes', 'total']),
    absent: findColumnIndex(headers, ['classes absent', 'absent', 'total absent']),
  }

  // Fallback for section tabs whose percentage column has a blank header cell (e.g. S-05 to S-10)
  if (cols.percentage === -1 && rows.length > headerIdx + 1) {
    const sampleRows = rows.slice(headerIdx + 1, headerIdx + 6)
    const maxCols = Math.max(...sampleRows.map((r) => (r || []).length))
    for (let c = 0; c < maxCols; c += 1) {
      if (c === cols.rollNumber) continue
      const hasPercentSign = sampleRows.some((r) => String(r?.[c] ?? '').trim().endsWith('%'))
      if (hasPercentSign) {
        cols.percentage = c
        break
      }
    }
  }

  if (cols.rollNumber === -1) {
    return records
  }

  for (let i = headerIdx + 1; i < rows.length; i += 1) {
    const row = rows[i] || []
    const rollNumber = normalizeRollNumber(row[cols.rollNumber])
    if (!rollNumber) continue

    let percentage = cols.percentage !== -1 ? parseNumberOrNull(row[cols.percentage]) : null
    const attended = cols.attended !== -1 ? parseNumberOrNull(row[cols.attended]) : null
    const conducted = cols.conducted !== -1 ? parseNumberOrNull(row[cols.conducted]) : null
    let absent = cols.absent !== -1 ? parseNumberOrNull(row[cols.absent]) : null

    // If percentage is stored as a decimal ratio (e.g. 0.875), convert to 87.5
    if (percentage !== null && percentage > 0 && percentage <= 1) {
      percentage = Number((percentage * 100).toFixed(1))
    } else if (percentage !== null) {
      percentage = Number(percentage.toFixed(1))
    }

    // Only compute percentage if both attended & conducted are explicitly present
    if (percentage === null && attended !== null && conducted !== null && conducted > 0) {
      percentage = Number(((attended / conducted) * 100).toFixed(1))
    }

    if (absent === null && attended !== null && conducted !== null) {
      absent = Math.max(0, conducted - attended)
    }

    records.push({
      rollNumber,
      sectionTab: tabName,
      percentage,
      attended,
      conducted,
      absent,
    })
  }

  return records
}

/**
 * 3. Parse Student Marks Sheet.
 * Supports arbitrary subject/assessment columns dynamically so your real sheet columns
 * display accurately without hardcoding dummy subjects.
 */
export function parseMarksSheet(rows = []) {
  const byRoll = new Map()
  if (!rows.length) return { byRoll, columns: [] }

  const rollAliases = ['roll number', 'roll no', 'rollnumber', 'roll', 'student id', 'ht no', 'hall ticket']
  const headerIdx = detectHeaderRow(rows, rollAliases)
  const topHeaders = (rows[headerIdx] || []).map((h) => String(h ?? '').trim())
  const nextRow = (rows[headerIdx + 1] || []).map((h) => String(h ?? '').trim())

  // Detect 2-row grouped headers (e.g. "Mid I Marks" over "Gen AI | Maths | Total | %")
  const hasGroupedSubHeader =
    nextRow.length > 0 &&
    !nextRow[findColumnIndex(topHeaders, rollAliases)] &&
    nextRow.filter(Boolean).length >= 3

  let headers = topHeaders
  let dataStartIdx = headerIdx + 1
  let rollIdx = findColumnIndex(topHeaders, rollAliases)

  if (hasGroupedSubHeader) {
    let activeGroup = ''
    headers = nextRow.map((sub, i) => {
      const top = topHeaders[i] || ''
      if (top) activeGroup = top.replace(/\s+/g, ' ').trim()
      if (!sub) return top
      const cleanSub = sub.replace(/\s+/g, ' ').trim()
      if (activeGroup && normalizeHeader(activeGroup) !== normalizeHeader(cleanSub)) {
        return `${activeGroup} – ${cleanSub}`
      }
      return cleanSub
    })
    dataStartIdx = headerIdx + 2
    rollIdx = findColumnIndex(topHeaders, rollAliases)
  }

  if (rollIdx === -1) return { byRoll, columns: [] }

  const ignoreHeaders = new Set([
    normalizeHeader('s no'),
    normalizeHeader('sno'),
    normalizeHeader('serial no'),
    normalizeHeader('student name'),
    normalizeHeader('name'),
    normalizeHeader('branch'),
    normalizeHeader('section'),
    normalizeHeader('student section'),
    normalizeHeader('batch'),
    normalizeHeader('registered accounts uid'),
    normalizeHeader('niat id'),
  ])

  const scoreColumns = headers
    .map((label, index) => ({ label, index, norm: normalizeHeader(label) }))
    .filter(
      (col) =>
        col.label &&
        col.index !== rollIdx &&
        !ignoreHeaders.has(col.norm)
    )

  for (let i = dataStartIdx; i < rows.length; i += 1) {
    const row = rows[i] || []
    const rollNumber = normalizeRollNumber(row[rollIdx])
    if (!rollNumber) continue

    const entries = scoreColumns.map((col) => {
      const rawValue = row[col.index]
      const numeric = parseNumberOrNull(rawValue)
      return {
        label: col.label,
        value: numeric !== null ? numeric : cleanText(rawValue) || null,
        numeric,
      }
    })

    const hasAnyValue = entries.some((e) => e.value !== null && e.value !== '')
    if (!hasAnyValue) continue

    byRoll.set(rollNumber, {
      rollNumber,
      entries,
    })
  }

  return {
    byRoll,
    columns: scoreColumns.map((c) => c.label),
  }
}

function parseDateLabel(label = '') {
  const match = String(label ?? '').trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month, day }
}

/**
 * Returns true if the given DD-MM-YYYY / DD/MM/YYYY date is strictly AFTER today.
 * Uses local calendar date so new days automatically unlock at midnight.
 */
export function isFutureDate(label = '') {
  const parsed = parseDateLabel(label)
  if (!parsed) return false
  const now = new Date()
  const todayKey = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
  const dateKey = parsed.year * 10000 + parsed.month * 100 + parsed.day
  return dateKey > todayKey
}

/**
 * 4. Parse real daily headcount (Today, Yesterday, stock-style trend) from the
 * "Morning Attendance " subsheet using TRUE/FALSE values across valid date columns.
 */
export function parseDailyHeadcount(rows = [], validRollSet = null) {
  if (!rows.length) return []

  const header = rows[0] || []
  const rollIdx = findColumnIndex(header, [
    'roll number',
    'roll no',
    'rollnumber',
    'roll',
    'student id',
  ])

  const dateRegex = /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/
  const dateCols = []
  for (let c = 0; c < header.length; c += 1) {
    const label = String(header[c] ?? '').trim()
    if (dateRegex.test(label) && !isFutureDate(label)) {
      dateCols.push({ index: c, label })
    }
  }

  if (dateCols.length === 0) return []

  const counts = dateCols.map((col) => ({
    date: col.label,
    present: 0,
    absent: 0,
    totalMarked: 0,
  }))

  const seenRolls = new Set()

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r] || []
    if (rollIdx !== -1) {
      const roll = normalizeRollNumber(row[rollIdx])
      if (!roll) continue
      if (validRollSet && validRollSet.size > 0 && !validRollSet.has(roll)) continue
      if (seenRolls.has(roll)) continue
      seenRolls.add(roll)
    }

    for (let i = 0; i < dateCols.length; i += 1) {
      const raw = String(row[dateCols[i].index] ?? '').trim().toUpperCase()
      if (raw === 'TRUE' || raw === 'P' || raw === 'PRESENT' || raw === '1') {
        counts[i].present += 1
        counts[i].totalMarked += 1
      } else if (raw === 'FALSE' || raw === 'A' || raw === 'ABSENT' || raw === '0') {
        counts[i].absent += 1
        counts[i].totalMarked += 1
      }
    }
  }

  const totalStrength = validRollSet && validRollSet.size > 0 ? validRollSet.size : seenRolls.size

  return counts
    .filter((d) => d.totalMarked > 0)
    .map((d, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1].present : d.present
      const delta = d.present - prev
      const denom = totalStrength || d.totalMarked
      return {
        date: d.date,
        present: d.present,
        absent: Math.max(0, denom - d.present),
        totalStrength: denom,
        percentage: denom > 0 ? Number(((d.present / denom) * 100).toFixed(1)) : 0,
        delta,
        isFirstDay: idx === 0,
      }
    })
}

/**
 * 5. Parse per-student day-by-day, weekly, and monthly attendance from the
 * "Morning Attendance" sheet so the HOD can track whether each student is
 * improving or declining over time.
 */
export function parseStudentDailyAttendance(rows = [], validRollSet = null) {
  const byRoll = new Map()
  if (!rows.length) return byRoll

  const header = rows[0] || []
  const rollIdx = findColumnIndex(header, [
    'roll number',
    'roll no',
    'rollnumber',
    'roll',
    'student id',
  ])
  if (rollIdx === -1) return byRoll

  const dateRegex = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  const dateCols = []
  for (let c = 0; c < header.length; c += 1) {
    const label = String(header[c] ?? '').trim()
    const match = label.match(dateRegex)
    if (match && !isFutureDate(label)) {
      const day = Number(match[1])
      const monthNum = Number(match[2])
      const monthLabel = MONTH_NAMES[monthNum - 1] || `M${monthNum}`
      const year = match[3].length === 2 ? `20${match[3]}` : match[3]
      dateCols.push({ index: c, label, day, monthNum, monthKey: `${monthLabel} ${year}` })
    }
  }

  if (dateCols.length === 0) return byRoll

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r] || []
    const roll = normalizeRollNumber(row[rollIdx])
    if (!roll) continue
    if (validRollSet && validRollSet.size > 0 && !validRollSet.has(roll)) continue
    if (byRoll.has(roll)) continue

    const days = []
    for (let i = 0; i < dateCols.length; i += 1) {
      const raw = String(row[dateCols[i].index] ?? '').trim().toUpperCase()
      let status = null
      if (raw === 'TRUE' || raw === 'P' || raw === 'PRESENT' || raw === '1') {
        status = 'Present'
      } else if (raw === 'FALSE' || raw === 'A' || raw === 'ABSENT' || raw === '0') {
        status = 'Absent'
      }
      if (status) {
        days.push({
          date: dateCols[i].label,
          monthKey: dateCols[i].monthKey,
          status,
        })
      }
    }

    if (days.length === 0) continue

    // Monthly averages
    const monthMap = new Map()
    days.forEach((d) => {
      if (!monthMap.has(d.monthKey)) {
        monthMap.set(d.monthKey, { label: d.monthKey, present: 0, total: 0 })
      }
      const m = monthMap.get(d.monthKey)
      m.total += 1
      if (d.status === 'Present') m.present += 1
    })
    const monthly = Array.from(monthMap.values()).map((m) => ({
      label: m.label,
      present: m.present,
      total: m.total,
      percentage: Number(((m.present / m.total) * 100).toFixed(1)),
    }))

    // Weekly averages (chunks of 5 working days)
    const weekly = []
    for (let i = 0; i < days.length; i += 5) {
      const chunk = days.slice(i, i + 5)
      const present = chunk.filter((d) => d.status === 'Present').length
      const weekNum = Math.floor(i / 5) + 1
      weekly.push({
        label: `W${weekNum}`,
        range: chunk.length > 1 ? `${chunk[0].date} – ${chunk[chunk.length - 1].date}` : chunk[0].date,
        present,
        total: chunk.length,
        percentage: Number(((present / chunk.length) * 100).toFixed(1)),
      })
    }

    // Trend status: compare recent 5 days vs previous 5 days (or 2nd half vs 1st half)
    const windowSize = Math.min(5, Math.floor(days.length / 2))
    let trend = 'Steady'
    let trendDelta = 0
    if (windowSize >= 2) {
      const recent = days.slice(-windowSize)
      const earlier = days.slice(-(windowSize * 2), -windowSize)
      const recentPct = (recent.filter((d) => d.status === 'Present').length / recent.length) * 100
      const earlierPct = (earlier.filter((d) => d.status === 'Present').length / earlier.length) * 100
      trendDelta = Number((recentPct - earlierPct).toFixed(1))
      if (trendDelta >= 5) trend = 'Improving'
      else if (trendDelta <= -5) trend = 'Declining'
    }

    byRoll.set(roll, {
      days,
      monthly,
      weekly,
      trend,
      trendDelta,
    })
  }

  return byRoll
}

/**
 * 6. Parse Semester 2 daily attendance sheet.
 * Strictly ignores blank cells, holidays, non-working days, and missing entries:
 * they are NOT counted in the denominator and NOT treated as absences.
 * Computes overall, monthly, weekly, and day-by-day stats per student.
 */
export function parseSemester2Attendance(rows = [], validRollSet = null) {
  const attendanceByRoll = new Map()
  if (!rows.length) return attendanceByRoll

  const headerIdx = detectHeaderRow(rows, [
    'roll number',
    'roll no',
    'rollnumber',
    'roll',
    'student id',
    'ht no',
    'hall ticket',
  ])
  const header = rows[headerIdx] || []
  const rollIdx = findColumnIndex(header, [
    'roll number',
    'roll no',
    'rollnumber',
    'roll',
    'student id',
    'ht no',
    'hall ticket',
  ])
  if (rollIdx === -1) return attendanceByRoll

  const dateRegex = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  const dateCols = []
  for (let c = 0; c < header.length; c += 1) {
    if (c === rollIdx) continue
    const label = String(header[c] ?? '').trim()
    const match = label.match(dateRegex)
    if (match && !isFutureDate(label)) {
      const monthNum = Number(match[2])
      const monthLabel = MONTH_NAMES[monthNum - 1] || `M${monthNum}`
      const year = match[3].length === 2 ? `20${match[3]}` : match[3]
      dateCols.push({ index: c, label, monthKey: `${monthLabel} ${year}` })
    }
  }

  if (dateCols.length === 0) return attendanceByRoll

  const PRESENT_TOKENS = new Set(['TRUE', 'P', 'PRESENT', '1', 'YES'])
  const ABSENT_TOKENS = new Set(['FALSE', 'A', 'ABSENT', '0', 'NO'])

  for (let r = headerIdx + 1; r < rows.length; r += 1) {
    const row = rows[r] || []
    const roll = normalizeRollNumber(row[rollIdx])
    if (!roll) continue
    if (validRollSet && validRollSet.size > 0 && !validRollSet.has(roll)) continue
    if (attendanceByRoll.has(roll)) continue

    const days = []
    for (let i = 0; i < dateCols.length; i += 1) {
      const raw = String(row[dateCols[i].index] ?? '').trim().toUpperCase()
      // Skip blank, holiday, non-working, or unknown tokens completely
      if (PRESENT_TOKENS.has(raw)) {
        days.push({ date: dateCols[i].label, monthKey: dateCols[i].monthKey, status: 'Present' })
      } else if (ABSENT_TOKENS.has(raw)) {
        days.push({ date: dateCols[i].label, monthKey: dateCols[i].monthKey, status: 'Absent' })
      }
    }

    if (days.length === 0) {
      attendanceByRoll.set(roll, {
        rollNumber: roll,
        sectionTab: 'Semester 2 Attendance',
        percentage: null,
        attended: 0,
        conducted: 0,
        absent: 0,
        dailyTracking: null,
      })
      continue
    }

    const totalWorkingDays = days.length
    const totalPresent = days.filter((d) => d.status === 'Present').length
    const totalAbsent = totalWorkingDays - totalPresent
    const percentage = Number(((totalPresent / totalWorkingDays) * 100).toFixed(1))

    // Monthly breakdown from actual working days
    const monthMap = new Map()
    days.forEach((d) => {
      if (!monthMap.has(d.monthKey)) {
        monthMap.set(d.monthKey, { label: d.monthKey, present: 0, absent: 0, total: 0 })
      }
      const m = monthMap.get(d.monthKey)
      m.total += 1
      if (d.status === 'Present') m.present += 1
      else m.absent += 1
    })
    const monthly = Array.from(monthMap.values()).map((m) => ({
      ...m,
      percentage: Number(((m.present / m.total) * 100).toFixed(1)),
    }))

    // Weekly breakdown (chunks of 5 actual working days)
    const weekly = []
    for (let i = 0; i < days.length; i += 5) {
      const chunk = days.slice(i, i + 5)
      const present = chunk.filter((d) => d.status === 'Present').length
      const absent = chunk.length - present
      const weekNum = Math.floor(i / 5) + 1
      weekly.push({
        label: `W${weekNum}`,
        range: chunk.length > 1 ? `${chunk[0].date} – ${chunk[chunk.length - 1].date}` : chunk[0].date,
        present,
        absent,
        total: chunk.length,
        percentage: Number(((present / chunk.length) * 100).toFixed(1)),
      })
    }

    // Trend status: recent window vs earlier window
    const windowSize = Math.min(5, Math.floor(days.length / 2))
    let trend = 'Steady'
    let trendDelta = 0
    if (windowSize >= 2) {
      const recent = days.slice(-windowSize)
      const earlier = days.slice(-(windowSize * 2), -windowSize)
      const recentPct = (recent.filter((d) => d.status === 'Present').length / recent.length) * 100
      const earlierPct = (earlier.filter((d) => d.status === 'Present').length / earlier.length) * 100
      trendDelta = Number((recentPct - earlierPct).toFixed(1))
      if (trendDelta >= 5) trend = 'Improving'
      else if (trendDelta <= -5) trend = 'Declining'
    }

    attendanceByRoll.set(roll, {
      rollNumber: roll,
      sectionTab: 'Semester 2 Attendance',
      percentage,
      attended: totalPresent,
      conducted: totalWorkingDays,
      absent: totalAbsent,
      dailyTracking: {
        days,
        monthly,
        weekly,
        trend,
        trendDelta,
      },
    })
  }

  return attendanceByRoll
}

/**
 * 7. Parse Semester 2 Morning + Afternoon sheets separately, calculate independent
 * Morning, Afternoon, and Combined stats, detect partial-day absences, and generate
 * real Smart Attendance Notifications for the HOD.
 */
export function parseSemester2MorningAfternoon(
  morningRows = [],
  afternoonRows = [],
  studentMap = new Map()
) {
  const extractSessionMap = (rows) => {
    const map = new Map()
    if (!rows.length) return { map, dateCols: [] }

    const rollAliases = ['roll number', 'roll no', 'rollnumber', 'roll', 'student id', 'ht no', 'hall ticket']
    const headerIdx = detectHeaderRow(rows, rollAliases)
    const header = rows[headerIdx] || []
    const rollIdx = findColumnIndex(header, rollAliases)
    if (rollIdx === -1) return { map, dateCols: [] }

    const dateRegex = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/
    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const dateCols = []
    for (let c = 0; c < header.length; c += 1) {
      if (c === rollIdx) continue
      const label = String(header[c] ?? '').trim()
      const match = label.match(dateRegex)
      if (match && !isFutureDate(label)) {
        const monthNum = Number(match[2])
        const monthLabel = MONTH_NAMES[monthNum - 1] || `M${monthNum}`
        const year = match[3].length === 2 ? `20${match[3]}` : match[3]
        dateCols.push({ index: c, label, monthKey: `${monthLabel} ${year}` })
      }
    }

    const PRESENT_TOKENS = new Set(['TRUE', 'P', 'PRESENT', '1', 'YES'])
    const ABSENT_TOKENS = new Set(['FALSE', 'A', 'ABSENT', '0', 'NO'])

    for (let r = headerIdx + 1; r < rows.length; r += 1) {
      const row = rows[r] || []
      const roll = normalizeRollNumber(row[rollIdx])
      if (!roll) continue
      if (studentMap.size > 0 && !studentMap.has(roll)) continue
      if (map.has(roll)) continue

      const byDate = new Map()
      for (let i = 0; i < dateCols.length; i += 1) {
        const raw = String(row[dateCols[i].index] ?? '').trim().toUpperCase()
        if (PRESENT_TOKENS.has(raw)) {
          byDate.set(dateCols[i].label, { status: 'Present', monthKey: dateCols[i].monthKey })
        } else if (ABSENT_TOKENS.has(raw)) {
          byDate.set(dateCols[i].label, { status: 'Absent', monthKey: dateCols[i].monthKey })
        }
      }
      map.set(roll, byDate)
    }

    return { map, dateCols }
  }

  const morning = extractSessionMap(morningRows)
  const afternoon = extractSessionMap(afternoonRows)

  // Ordered unique dates
  const dateOrder = []
  const seenDates = new Set()
  const monthByDate = new Map()
  for (const col of [...morning.dateCols, ...afternoon.dateCols]) {
    if (!seenDates.has(col.label)) {
      seenDates.add(col.label)
      dateOrder.push(col.label)
      monthByDate.set(col.label, col.monthKey)
    }
  }

  const allRolls = new Set([...morning.map.keys(), ...afternoon.map.keys()])
  const attendanceByRoll = new Map()
  const notifications = []

  const calcStats = (present, absent) => {
    const total = present + absent
    return {
      present,
      absent,
      total,
      percentage: total > 0 ? Number(((present / total) * 100).toFixed(1)) : null,
    }
  }

  for (const roll of allRolls) {
    const mDates = morning.map.get(roll) || new Map()
    const aDates = afternoon.map.get(roll) || new Map()
    const student = studentMap.get(roll) || { name: roll, section: '' }

    let mPresent = 0
    let mAbsent = 0
    let aPresent = 0
    let aAbsent = 0
    const days = []
    const partialDays = []

    for (const date of dateOrder) {
      const mStatus = mDates.get(date)?.status || null
      const aStatus = aDates.get(date)?.status || null
      if (!mStatus && !aStatus) continue

      if (mStatus === 'Present') mPresent += 1
      else if (mStatus === 'Absent') mAbsent += 1

      if (aStatus === 'Present') aPresent += 1
      else if (aStatus === 'Absent') aAbsent += 1

      const isPartial =
        (mStatus === 'Present' && aStatus === 'Absent') ||
        (mStatus === 'Absent' && aStatus === 'Present')

      if (isPartial) {
        const missedSession = mStatus === 'Present' ? 'Afternoon' : 'Morning'
        partialDays.push({
          date,
          morningStatus: mStatus,
          afternoonStatus: aStatus,
          missedSession,
        })
        notifications.push({
          id: `${roll}-${date}`,
          rollNumber: roll,
          name: student.name || roll,
          section: student.section || 'Unknown Section',
          date,
          missedSession,
          message:
            mStatus === 'Present'
              ? `Student ${student.name || roll} from ${student.section || 'their section'} was present in the Morning but absent in the Afternoon on ${date}.`
              : `Student ${student.name || roll} from ${student.section || 'their section'} was absent in the Morning but present in the Afternoon on ${date}.`,
        })
      }

      const dayStatus =
        isPartial
          ? 'Partial'
          : mStatus === 'Absent' || aStatus === 'Absent'
            ? 'Absent'
            : 'Present'

      // Working-day logic: Present if student attended at least one session (Morning OR Afternoon)
      const isDayPresent = mStatus === 'Present' || aStatus === 'Present'

      days.push({
        date,
        monthKey: monthByDate.get(date) || '',
        status: dayStatus,
        isDayPresent,
        morningStatus: mStatus,
        afternoonStatus: aStatus,
      })
    }

    const morningStats = calcStats(mPresent, mAbsent)
    const afternoonStats = calcStats(aPresent, aAbsent)
    const totalWorkingDays = days.length
    const daysAttended = days.filter((d) => d.isDayPresent).length
    const daysMissed = totalWorkingDays - daysAttended
    const workingDayStats = {
      present: daysAttended,
      absent: daysMissed,
      total: totalWorkingDays,
      percentage:
        totalWorkingDays > 0
          ? Number(((daysAttended / totalWorkingDays) * 100).toFixed(1))
          : null,
    }

    // Monthly working-day stats (day is Present if at least one session attended)
    const monthMap = new Map()
    days.forEach((d) => {
      if (!monthMap.has(d.monthKey)) {
        monthMap.set(d.monthKey, {
          label: d.monthKey,
          present: 0,
          absent: 0,
          total: 0,
          mPresent: 0,
          mAbsent: 0,
          mTotal: 0,
          aPresent: 0,
          aAbsent: 0,
          aTotal: 0,
        })
      }
      const m = monthMap.get(d.monthKey)
      m.total += 1
      if (d.isDayPresent) m.present += 1
      else m.absent += 1

      if (d.morningStatus) {
        m.mTotal += 1
        if (d.morningStatus === 'Present') m.mPresent += 1
        else m.mAbsent += 1
      }
      if (d.afternoonStatus) {
        m.aTotal += 1
        if (d.afternoonStatus === 'Present') m.aPresent += 1
        else m.aAbsent += 1
      }
    })
    const monthly = Array.from(monthMap.values()).map((m) => ({
      label: m.label,
      present: m.present,
      absent: m.absent,
      total: m.total,
      percentage: m.total > 0 ? Number(((m.present / m.total) * 100).toFixed(1)) : 0,
      morningPercentage: m.mTotal > 0 ? Number(((m.mPresent / m.mTotal) * 100).toFixed(1)) : null,
      afternoonPercentage: m.aTotal > 0 ? Number(((m.aPresent / m.aTotal) * 100).toFixed(1)) : null,
    }))

    // Weekly working-day stats grouped by actual calendar week (Monday–Sunday) with clear date range
    const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const formatShortLabel = (dateStr) => {
      const p = parseDateLabel(dateStr)
      if (!p) return dateStr
      return `${p.day} ${MONTH_SHORT[p.month - 1] || ''}`.trim()
    }
    const getWeekBucket = (dateStr) => {
      const p = parseDateLabel(dateStr)
      if (!p) return { key: dateStr, start: dateStr, end: dateStr }
      const dt = new Date(Date.UTC(p.year, p.month - 1, p.day))
      const dayOfWeek = dt.getUTCDay() // 0=Sun..6=Sat
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
      const monday = new Date(dt)
      monday.setUTCDate(dt.getUTCDate() + diffToMonday)
      const key = `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`
      return { key }
    }

    const weekMap = new Map()
    days.forEach((d) => {
      const { key } = getWeekBucket(d.date)
      if (!weekMap.has(key)) {
        weekMap.set(key, { key, dates: [], present: 0, absent: 0, total: 0 })
      }
      const w = weekMap.get(key)
      w.dates.push(d.date)
      w.total += 1
      if (d.isDayPresent) w.present += 1
      else w.absent += 1
    })

    const weekly = Array.from(weekMap.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((w, idx) => {
        const first = w.dates[0]
        const last = w.dates[w.dates.length - 1]
        const range = first === last ? formatShortLabel(first) : `${formatShortLabel(first)} – ${formatShortLabel(last)}`
        return {
          label: range,
          weekCode: `W${idx + 1}`,
          range,
          present: w.present,
          absent: w.absent,
          total: w.total,
          percentage: w.total > 0 ? Number(((w.present / w.total) * 100).toFixed(1)) : 0,
        }
      })

    const windowSize = Math.min(5, Math.floor(days.length / 2))
    let trend = 'Steady'
    let trendDelta = 0
    if (windowSize >= 2) {
      const scoreChunk = (arr) =>
        arr.length > 0 ? (arr.filter((d) => d.isDayPresent).length / arr.length) * 100 : 0
      trendDelta = Number(
        (scoreChunk(days.slice(-windowSize)) - scoreChunk(days.slice(-(windowSize * 2), -windowSize))).toFixed(1)
      )
      if (trendDelta >= 5) trend = 'Improving'
      else if (trendDelta <= -5) trend = 'Declining'
    }

    attendanceByRoll.set(roll, {
      rollNumber: roll,
      sectionTab: 'Morning & Afternoon',
      percentage: workingDayStats.percentage,
      attended: workingDayStats.present,
      conducted: workingDayStats.total,
      absent: workingDayStats.absent,
      sessionBreakdown: {
        morning: morningStats,
        afternoon: afternoonStats,
        combined: workingDayStats,
        partialDaysCount: partialDays.length,
        partialDays,
      },
      dailyTracking: days.length > 0 ? { days, monthly, weekly, trend, trendDelta } : null,
    })
  }

  return { attendanceByRoll, notifications }
}

/**
 * 8. Parse the structured Semester 2 `Attendance_Dashboard` subsheet:
 *   - Module 1: Overall Analysis
 *   - Section-wise Overall
 *   - Branch-wise Overall
 *   - Module 2: Date-Selection Headcount (Section-wise & Branch-wise)
 */
export function parseAttendanceDashboardSheet(rows = []) {
  if (!rows.length) return null

  const cell = (r, c) => String(rows[r]?.[c] ?? '').trim()

  const readTable = (startCol, headerRowIdx, colCount, maxRows = 30) => {
    const out = []
    for (let r = headerRowIdx + 1; r < Math.min(rows.length, headerRowIdx + 1 + maxRows); r += 1) {
      const first = cell(r, startCol)
      if (!first) break
      const values = []
      for (let c = 0; c < colCount; c += 1) {
        values.push(cell(r, startCol + c))
      }
      out.push(values)
      if (first.toLowerCase() === 'total') break
    }
    return out
  }

  // Module 1 — Overall Analysis (Cols B–C, rows 4–12)
  const overall = {}
  for (let r = 4; r <= 12; r += 1) {
    const label = cell(r, 1)
    const val = cell(r, 2)
    if (label && val) overall[label] = val
  }

  // Section-wise Overall (find row where Col B === "Section-wise Overall")
  let sectionOverallRow = -1
  let branchOverallRow = -1
  let sectionHeadcountRow = -1
  let branchHeadcountRow = -1
  for (let r = 0; r < Math.min(rows.length, 60); r += 1) {
    const b = cell(r, 1).toLowerCase()
    const h = cell(r, 7).toLowerCase()
    if (b === 'section-wise overall') sectionOverallRow = r
    if (b === 'branch-wise overall') branchOverallRow = r
    if (h === 'section-wise headcount') sectionHeadcountRow = r
    if (h === 'branch-wise headcount') branchHeadcountRow = r
  }

  const mapOverallRow = (vals) => ({
    name: vals[0] || '',
    strength: vals[1] || '',
    morningPct: vals[2] || '',
    afternoonPct: vals[3] || '',
    overallPct: vals[4] || '',
  })

  const mapHeadcountRow = (vals) => ({
    name: vals[0] || '',
    totalStrength: vals[1] || '',
    morningPresent: vals[2] || '',
    morningAbsent: vals[3] || '',
    morningPct: vals[4] || '',
    afternoonPresent: vals[5] || '',
    afternoonPct: vals[6] || '',
  })

  const sectionOverall =
    sectionOverallRow !== -1 ? readTable(1, sectionOverallRow + 1, 5, 25).map(mapOverallRow) : []
  const branchOverall =
    branchOverallRow !== -1 ? readTable(1, branchOverallRow + 1, 5, 25).map(mapOverallRow) : []
  const sectionHeadcount =
    sectionHeadcountRow !== -1 ? readTable(7, sectionHeadcountRow + 1, 7, 25).map(mapHeadcountRow) : []
  const branchHeadcount =
    branchHeadcountRow !== -1 ? readTable(7, branchHeadcountRow + 1, 7, 25).map(mapHeadcountRow) : []

  return {
    tabName: 'Attendance_Dashboard',
    title: cell(1, 1) || 'SEM 2 — Real-Time Attendance Dashboard',
    selectedDate: cell(4, 8),
    overall,
    sectionOverall,
    branchOverall,
    sectionHeadcount,
    branchHeadcount,
  }
}
