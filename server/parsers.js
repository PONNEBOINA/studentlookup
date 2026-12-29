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
    if (dateRegex.test(label)) {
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
