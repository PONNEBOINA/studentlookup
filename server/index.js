import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import {
  createSheetsClient,
  extractSheetId,
  getSheetTabNames,
  getTabValues,
} from './sheetsClient.js'
import {
  normalizeRollNumber,
  parseAttendanceTab,
  parseDailyHeadcount,
  parseMarksSheet,
  parseStudentsSheet,
} from './parsers.js'

const app = express()
const PORT = Number(process.env.PORT || 3001)
const CACHE_TTL_MS = Number(process.env.SYNC_CACHE_TTL_MS || 60000)
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    methods: ['GET'], // Strictly read-only API
  })
)

// Reject any non-GET mutation attempts explicitly
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'OPTIONS') {
    return res.status(405).json({ error: 'Read-only API. Modifications are not permitted.' })
  }
  return next()
})

let cache = {
  data: null,
  fetchedAt: 0,
}

async function fetchAllSheetsSnapshot() {
  const studentsSheetId = extractSheetId(process.env.STUDENTS_SHEET_ID)
  const attendanceSheetId = extractSheetId(process.env.ATTENDANCE_SHEET_ID)
  // MARKS_SHEET_ID is optional; defaults to STUDENTS_SHEET_ID when Marks are a subsheet
  const marksSheetId = extractSheetId(process.env.MARKS_SHEET_ID) || studentsSheetId

  if (!studentsSheetId || !attendanceSheetId) {
    throw new Error(
      'Missing Sheet links/IDs. Set STUDENTS_SHEET_ID and ATTENDANCE_SHEET_ID in your .env file.'
    )
  }

  const sheets = createSheetsClient()
  const warnings = []

  // 1. Fetch Student Personal Details
  const studentTabs = process.env.STUDENTS_SHEET_TAB?.trim()
    ? [process.env.STUDENTS_SHEET_TAB.trim()]
    : await getSheetTabNames(sheets, studentsSheetId)
  const studentTab = studentTabs[0]
  if (!studentTab) {
    throw new Error('No tabs found in the Student Personal Details spreadsheet.')
  }
  const studentRows = await getTabValues(sheets, studentsSheetId, studentTab)
  const { students, duplicateCount } = parseStudentsSheet(studentRows)
  if (duplicateCount > 0) {
    warnings.push(`Skipped ${duplicateCount} duplicate Roll Number row(s) in Student Details sheet.`)
  }

  // 2. Fetch ALL Attendance Subsheets (section-wise)
  const configuredAttendanceTabs = process.env.ATTENDANCE_SHEET_TABS?.trim()
    ? process.env.ATTENDANCE_SHEET_TABS.split(',').map((t) => t.trim()).filter(Boolean)
    : await getSheetTabNames(sheets, attendanceSheetId)

  const attendanceByRoll = new Map()
  const attendanceTabsLoaded = []

  for (const tabName of configuredAttendanceTabs) {
    const rows = await getTabValues(sheets, attendanceSheetId, tabName)
    const parsed = parseAttendanceTab(tabName, rows)
    if (parsed.length > 0) {
      attendanceTabsLoaded.push(tabName)
      parsed.forEach((rec) => {
        if (!attendanceByRoll.has(rec.rollNumber)) {
          attendanceByRoll.set(rec.rollNumber, rec)
        }
      })
    }
  }

  // 3. Fetch Student Marks Subsheet
  const sameWorkbook = marksSheetId === studentsSheetId
  let marksTab = process.env.MARKS_SHEET_TAB?.trim() || ''
  if (!marksTab) {
    const marksTabs = await getSheetTabNames(sheets, marksSheetId)
    if (sameWorkbook) {
      // Auto-pick a tab matching marks/result/exam, otherwise the second tab (skipping studentTab)
      const otherTabs = marksTabs.filter((t) => t !== studentTab)
      marksTab =
        otherTabs.find((t) => /mark|result|exam|score|grade/i.test(t)) ||
        otherTabs[0] ||
        ''
    } else {
      marksTab = marksTabs[0] || ''
    }
  }
  const marksRows = marksTab ? await getTabValues(sheets, marksSheetId, marksTab) : []
  const { byRoll: marksByRoll, columns: markColumns } = parseMarksSheet(marksRows)

  // 4. Join strictly by Roll Number (never invent missing attendance or marks)
  const mergedStudents = students.map((student) => {
    const attendance = attendanceByRoll.get(student.rollNumber) || null
    const marks = marksByRoll.get(student.rollNumber) || null

    return {
      ...student,
      attendance,
      marks,
    }
  })

  // 5. Compute real section-wise summary (Headcount) from actual records
  const sectionMap = new Map()
  mergedStudents.forEach((student) => {
    const secKey = student.section || student.attendance?.sectionTab || 'Unassigned'
    if (!sectionMap.has(secKey)) {
      sectionMap.set(secKey, {
        sectionName: secKey,
        branch: student.branch || '',
        totalStudents: 0,
        withAttendance: 0,
        attendanceSum: 0,
      })
    }
    const entry = sectionMap.get(secKey)
    entry.totalStudents += 1
    if (student.attendance && typeof student.attendance.percentage === 'number') {
      entry.withAttendance += 1
      entry.attendanceSum += student.attendance.percentage
    }
  })

  const sectionSummary = Array.from(sectionMap.values())
    .map((entry) => ({
      sectionName: entry.sectionName,
      branch: entry.branch,
      totalStudents: entry.totalStudents,
      withAttendance: entry.withAttendance,
      missingAttendance: entry.totalStudents - entry.withAttendance,
      averageAttendance:
        entry.withAttendance > 0
          ? Number((entry.attendanceSum / entry.withAttendance).toFixed(1))
          : null,
    }))
    .sort((a, b) => (b.averageAttendance ?? -1) - (a.averageAttendance ?? -1))

  const studentsWithAttendance = mergedStudents.filter(
    (s) => s.attendance && typeof s.attendance.percentage === 'number'
  )

  // 6. Fetch real daily headcount trend from "Morning Attendance" tab (non-blocking)
  let dailyHeadcount = []
  try {
    const allAttTabs = await getSheetTabNames(sheets, attendanceSheetId)
    const morningTab = allAttTabs.find((t) => /morning/i.test(t))
    if (morningTab) {
      const morningRows = await getTabValues(sheets, attendanceSheetId, morningTab)
      const validRollSet = new Set(mergedStudents.map((s) => s.rollNumber))
      dailyHeadcount = parseDailyHeadcount(morningRows, validRollSet)
    }
  } catch (err) {
    warnings.push(`Daily headcount trend unavailable: ${err.message}`)
  }
  const overallAvgAttendance =
    studentsWithAttendance.length > 0
      ? Number(
          (
            studentsWithAttendance.reduce((sum, s) => sum + s.attendance.percentage, 0) /
            studentsWithAttendance.length
          ).toFixed(1)
        )
      : null

  return {
    syncedAt: new Date().toISOString(),
    syncIntervalMs: CACHE_TTL_MS,
    readOnly: true,
    meta: {
      totalStudents: mergedStudents.length,
      withAttendance: studentsWithAttendance.length,
      missingAttendance: mergedStudents.length - studentsWithAttendance.length,
      withMarks: mergedStudents.filter((s) => Boolean(s.marks)).length,
      overallAverageAttendance: overallAvgAttendance,
      attendanceTabsLoaded,
      markColumns,
    },
    sectionSummary,
    dailyHeadcount,
    students: mergedStudents,
    warnings,
  }
}

async function getCachedSnapshot(force = false) {
  const now = Date.now()
  if (!force && cache.data && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.data
  }
  const fresh = await fetchAllSheetsSnapshot()
  cache = { data: fresh, fetchedAt: now }
  return fresh
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    readOnly: true,
    configured: Boolean(
      process.env.STUDENTS_SHEET_ID &&
        process.env.ATTENDANCE_SHEET_ID
    ),
    lastSyncedAt: cache.data?.syncedAt || null,
  })
})

app.get('/api/dashboard', async (req, res) => {
  try {
    const force = req.query.refresh === '1'
    const snapshot = await getCachedSnapshot(force)
    res.json(snapshot)
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to sync Google Sheets data.' })
  }
})

app.get('/api/students', async (req, res) => {
  try {
    const snapshot = await getCachedSnapshot(req.query.refresh === '1')
    res.json({
      syncedAt: snapshot.syncedAt,
      total: snapshot.students.length,
      students: snapshot.students,
    })
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to fetch students.' })
  }
})

app.get('/api/students/:rollNumber', async (req, res) => {
  try {
    const target = normalizeRollNumber(req.params.rollNumber)
    const snapshot = await getCachedSnapshot(false)
    const match = snapshot.students.find((s) => s.rollNumber === target)
    if (!match) {
      return res.status(404).json({ error: `No student found for Roll Number "${target}".` })
    }
    return res.json({
      syncedAt: snapshot.syncedAt,
      student: match,
    })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch student.' })
  }
})

app.get('/api/headcount', async (req, res) => {
  try {
    const snapshot = await getCachedSnapshot(req.query.refresh === '1')
    res.json({
      syncedAt: snapshot.syncedAt,
      meta: snapshot.meta,
      sectionSummary: snapshot.sectionSummary,
      dailyHeadcount: snapshot.dailyHeadcount || [],
    })
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to fetch section summary.' })
  }
})

app.listen(PORT, () => {
  console.log(`MRU Student 360 read-only API running on http://localhost:${PORT}`)
})
