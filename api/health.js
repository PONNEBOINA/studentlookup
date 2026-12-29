export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Read-only API.' })
  }
  return res.status(200).json({
    ok: true,
    readOnly: true,
    configured: Boolean(
      process.env.STUDENTS_SHEET_ID && process.env.ATTENDANCE_SHEET_ID
    ),
    sem2Configured: Boolean(process.env.SEM2_ATTENDANCE_SHEET_URL?.trim()),
  })
}
