/**
 * Strictly read-only frontend API client for the MRU Student 360° backend.
 * All Google Sheets credentials remain strictly on the server (never in VITE_* env vars).
 */

export async function fetchDashboardSnapshot({ forceRefresh = false, semester = 1 } = {}) {
  const params = new URLSearchParams()
  params.set('semester', String(semester === 2 ? 2 : 1))
  if (forceRefresh) params.set('refresh', '1')
  const response = await fetch(`/api/dashboard?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : payload.error?.message || payload.message || `Failed to load student data (HTTP ${response.status}).`
    throw new Error(message)
  }

  return payload
}
