/**
 * Pure helper functions for searching, filtering, and summarizing real student records
 * fetched from the read-only Google Sheets backend.
 */

export function normalizeRoll(value = '') {
  return String(value ?? '').trim().toUpperCase()
}

export function findStudentByRollNumber(students = [], rawQuery = '') {
  const normalized = normalizeRoll(rawQuery)
  if (!normalized) return null
  return students.find((student) => normalizeRoll(student.rollNumber) === normalized) || null
}

export function filterStudents(students = [], rawQuery = '') {
  const q = String(rawQuery ?? '').trim().toLowerCase()
  if (!q) return students
  return students.filter(
    (student) =>
      student.rollNumber.toLowerCase().includes(q) ||
      student.name.toLowerCase().includes(q) ||
      student.branch.toLowerCase().includes(q) ||
      student.section.toLowerCase().includes(q)
  )
}

export function formatSyncTime(isoString) {
  if (!isoString) return 'Not synced yet'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Not synced yet'
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
