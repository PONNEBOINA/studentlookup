import {
  createSheetsClient,
  extractSheetId,
  getSheetTabNames,
  getTabValues,
} from '../server/sheetsClient.js'
import {
  parseAttendanceTab,
  parseDailyHeadcount,
  parseMarksSheet,
  parseSemester2Attendance,
  parseSemester2MorningAfternoon,
  parseStudentDailyAttendance,
  parseStudentsSheet,
} from '../server/parsers.js'

const CACHE_TTL_MS = Number(process.env.SYNC_CACHE_TTL_MS || 60000)
const cacheBySemester = {
  1: { data: null, fetchedAt: 0 },
  2: { data: null, fetchedAt: 0 },
}

function normalizeSemester(value) {
  return String(value ?? '1').trim() === '2' ? 2 : 1
}

async function fetchSnapshot(semester = 1) {
  const sem = normalizeSemester(semester)
  const studentsSheetId = extractSheetId(process.env.STUDENTS_SHEET_ID)
  const attendanceSheetId =
    sem === 2
      ? extractSheetId(process.env.SEM2_ATTENDANCE_SHEET_URL)
      : extractSheetId(process.env.ATTENDANCE_SHEET_ID)
  const marksSheetId = extractSheetId(process.env.MARKS_SHEET_ID) || studentsSheetId

  if (!studentsSheetId) {
    throw new Error('Missing STUDENTS_SHEET_ID in Vercel Environment Variables.')
  }
  if (!attendanceSheetId) {
    throw new Error(
      sem === 2
        ? 'Missing SEM2_ATTENDANCE_SHEET_URL in Vercel Environment Variables.'
        : 'Missing ATTENDANCE_SHEET_ID in Vercel Environment Variables.'
    )
  }

  const sheets = createSheetsClient()
  const warnings = []

  // 1. Student Personal Details
  const studentTabs = process.env.STUDENTS_SHEET_TAB?.trim()
    ? [process.env.STUDENTS_SHEET_TAB.trim()]
    : await getSheetTabNames(sheets, studentsSheetId)
  const studentTab = studentTabs[0]
  if (!studentTab) {
    throw new Error('No tabs found in Student Personal Details sheet.')
  }
  const studentRows = await getTabValues(sheets, studentsSheetId, studentTab)
  const { students, duplicateCount } = parseStudentsSheet(studentRows)
  if (duplicateCount > 0) {
    warnings.push(`Skipped ${duplicateCount} duplicate Roll Number row(s).`)
  }

  // 2. Attendance (strictly separated by semester)
  let attendanceByRoll = new Map()
  const attendanceTabsLoaded = []
  let dailyHeadcount = []
  let studentDailyMap = new Map()
  let partialDayNotifications = []
  let sem2Dashboard = null

  if (sem === 1) {
    const configuredTabs = process.env.ATTENDANCE_SHEET_TABS?.trim()
      ? process.env.ATTENDANCE_SHEET_TABS.split(',').map((t) => t.trim()).filter(Boolean)
      : await getSheetTabNames(sheets, attendanceSheetId)

    for (const tabName of configuredTabs) {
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
  } else {
    const availableTabs = await getSheetTabNames(sheets, attendanceSheetId)
    const configuredTabs = process.env.SEM2_ATTENDANCE_SHEET_TAB?.trim()
      ? process.env.SEM2_ATTENDANCE_SHEET_TAB.split(',').map((t) => t.trim()).filter(Boolean)
      : availableTabs

    const targetTabs = configuredTabs
      .map(
        (wanted) =>
          availableTabs.find((actual) => actual.trim().toLowerCase() === wanted.toLowerCase()) ||
          wanted
      )
      .filter((tab, idx, arr) => arr.indexOf(tab) === idx)

    const validRollSet = new Set(students.map((s) => s.rollNumber))
    const studentMap = new Map(students.map((s) => [s.rollNumber, s]))
    const morningTab = targetTabs.find((t) => /morning/i.test(t))
    const afternoonTab = targetTabs.find((t) => /afternoon/i.test(t))
    const dashboardTab = availableTabs.find((t) => /attendance.?dashboard/i.test(t))

    if (morningTab && afternoonTab) {
      const [morningRows, afternoonRows] = await Promise.all([
        getTabValues(sheets, attendanceSheetId, morningTab),
        getTabValues(sheets, attendanceSheetId, afternoonTab),
      ])
      const result = parseSemester2MorningAfternoon(morningRows, afternoonRows, studentMap)
      attendanceByRoll = result.attendanceByRoll
      partialDayNotifications = result.notifications
      dailyHeadcount = parseDailyHeadcount(morningRows, validRollSet)
      attendanceTabsLoaded.push(morningTab.trim(), afternoonTab.trim())
    } else {
      const mergedSem2 = new Map()
      for (const tabName of targetTabs) {
        const sem2Rows = await getTabValues(sheets, attendanceSheetId, tabName)
        const parsed = parseSemester2Attendance(sem2Rows, validRollSet)
        if (parsed.size > 0) {
          attendanceTabsLoaded.push(tabName.trim())
          parsed.forEach((rec, roll) => {
            if (!mergedSem2.has(roll)) mergedSem2.set(roll, { ...rec, sectionTab: tabName.trim() })
          })
        }
        if (dailyHeadcount.length === 0) {
          dailyHeadcount = parseDailyHeadcount(sem2Rows, validRollSet)
        }
      }
      attendanceByRoll = mergedSem2
    }

    if (dashboardTab) {
      try {
        const dashRows = await getTabValues(sheets, attendanceSheetId, dashboardTab)
        const overall = {}
        for (let r = 4; r < Math.min(dashRows.length, 15); r += 1) {
          const label = String(dashRows[r]?.[1] ?? '').trim()
          const val = String(dashRows[r]?.[2] ?? '').trim()
          if (label && val) overall[label] = val
        }
        sem2Dashboard = {
          tabName: dashboardTab.trim(),
          title: String(dashRows[1]?.[1] ?? '').trim(),
          selectedDate: String(dashRows[4]?.[8] ?? '').trim(),
          overall,
        }
        attendanceTabsLoaded.push(dashboardTab.trim())
      } catch (err) {
        warnings.push(`Attendance_Dashboard tab could not be loaded: ${err.message}`)
      }
    }
  }

  // 3. Marks subsheet
  const sameWorkbook = marksSheetId === studentsSheetId
  let marksTab = process.env.MARKS_SHEET_TAB?.trim() || ''
  if (!marksTab) {
    const marksTabs = await getSheetTabNames(sheets, marksSheetId)
    if (sameWorkbook) {
      const otherTabs = marksTabs.filter((t) => t !== studentTab)
      marksTab = otherTabs.find((t) => /mark|result|exam|score|grade/i.test(t)) || otherTabs[0] || ''
    } else {
      marksTab = marksTabs[0] || ''
    }
  }
  const marksRows = marksTab ? await getTabValues(sheets, marksSheetId, marksTab) : []
  const { byRoll: marksByRoll, columns: markColumns } = parseMarksSheet(marksRows)

  // 4. Join by Roll Number
  const mergedStudents = students.map((student) => ({
    ...student,
    attendance: attendanceByRoll.get(student.rollNumber) || null,
    marks: marksByRoll.get(student.rollNumber) || null,
  }))

  // 5. Semester 1 daily tracking from Morning Attendance
  if (sem === 1) {
    try {
      const allAttTabs = await getSheetTabNames(sheets, attendanceSheetId)
      const morningTab = allAttTabs.find((t) => /morning/i.test(t))
      if (morningTab) {
        const morningRows = await getTabValues(sheets, attendanceSheetId, morningTab)
        const validRollSet = new Set(mergedStudents.map((s) => s.rollNumber))
        dailyHeadcount = parseDailyHeadcount(morningRows, validRollSet)
        studentDailyMap = parseStudentDailyAttendance(morningRows, validRollSet)
      }
    } catch (err) {
      warnings.push(`Daily headcount trend unavailable: ${err.message}`)
    }

    mergedStudents.forEach((student) => {
      const daily = studentDailyMap.get(student.rollNumber) || null
      if (daily && student.attendance) {
        student.attendance.dailyTracking = daily
      } else if (daily) {
        student.attendance = {
          rollNumber: student.rollNumber,
          sectionTab: student.section || 'Morning Attendance',
          percentage: null,
          attended: null,
          conducted: null,
          absent: null,
          dailyTracking: daily,
        }
      }
    })
  }

  // 6. Section summary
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

  const withAtt = mergedStudents.filter(
    (s) => s.attendance && typeof s.attendance.percentage === 'number'
  )
  const overallAvg =
    withAtt.length > 0
      ? Number((withAtt.reduce((sum, s) => sum + s.attendance.percentage, 0) / withAtt.length).toFixed(1))
      : null

  return {
    semester: sem,
    syncedAt: new Date().toISOString(),
    syncIntervalMs: CACHE_TTL_MS,
    readOnly: true,
    meta: {
      totalStudents: mergedStudents.length,
      withAttendance: withAtt.length,
      missingAttendance: mergedStudents.length - withAtt.length,
      withMarks: mergedStudents.filter((s) => Boolean(s.marks)).length,
      overallAverageAttendance: overallAvg,
      attendanceTabsLoaded,
      markColumns,
    },
    sectionSummary,
    dailyHeadcount,
    partialDayNotifications,
    sem2Dashboard,
    students: mergedStudents,
    warnings,
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Read-only API. Modifications are not permitted.' })
  }

  try {
    const sem = normalizeSemester(req.query.semester)
    const force = req.query.refresh === '1'
    const slot = cacheBySemester[sem]
    const now = Date.now()
    if (!force && slot.data && now - slot.fetchedAt < CACHE_TTL_MS) {
      return res.status(200).json(slot.data)
    }
    const fresh = await fetchSnapshot(sem)
    cacheBySemester[sem] = { data: fresh, fetchedAt: now }
    return res.status(200).json(fresh)
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to sync Google Sheets data.' })
  }
}
