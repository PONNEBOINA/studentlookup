import { google } from 'googleapis'

const READ_ONLY_SCOPE = ['https://www.googleapis.com/auth/spreadsheets.readonly']

/**
 * Extracts a Google Spreadsheet ID from either a full Google Sheets URL
 * (e.g. https://docs.google.com/spreadsheets/d/<ID>/edit) or a raw ID string.
 */
export function extractSheetId(input = '') {
  const trimmed = String(input ?? '').trim()
  if (!trimmed) return ''
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  return match ? match[1] : trimmed
}

/**
 * Creates a strictly read-only Google Sheets v4 client.
 * Prefers Service Account credentials (for private university sheets),
 * with API Key fallback for read-only link-accessible sheets.
 */
export function createSheetsClient() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim()
  const rawKey = process.env.GOOGLE_PRIVATE_KEY?.trim()
  const apiKey = process.env.GOOGLE_API_KEY?.trim()

  if (email && rawKey) {
    const privateKey = rawKey
      .trim()
      .replace(/,\s*$/, '')
      .replace(/^["']+|["']+$/g, '')
      .replace(/\\\\n/g, '\n')
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n')
      .trim()
    const auth = new google.auth.JWT({
      email: email.replace(/^["']+|["']+$/g, '').trim(),
      key: privateKey,
      scopes: READ_ONLY_SCOPE,
    })
    return google.sheets({ version: 'v4', auth })
  }

  if (apiKey) {
    return google.sheets({ version: 'v4', auth: apiKey })
  }

  throw new Error(
    'Google Sheets credentials are not configured. Set GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_PRIVATE_KEY (recommended) or GOOGLE_API_KEY in .env.'
  )
}

/**
 * Fetches all tab titles from a spreadsheet (read-only metadata call).
 */
export async function getSheetTabNames(sheets, spreadsheetId) {
  const res = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets(properties(title))',
  })
  return (res.data.sheets || [])
    .map((s) => s.properties?.title)
    .filter(Boolean)
}

/**
 * Fetches cell values for a single tab (read-only).
 */
export async function getTabValues(sheets, spreadsheetId, tabName) {
  const safeName = `'${tabName.replace(/'/g, "''")}'`
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${safeName}!A1:ZZ`,
    valueRenderOption: 'FORMATTED_VALUE',
  })
  return res.data.values || []
}
