/**
 * Strictly read-only frontend API client for the MRU Student 360° backend.
 * All Google Sheets credentials remain strictly on the server (never in VITE_* env vars).
 */

export async function fetchDashboardSnapshot({ forceRefresh = false } = {}) {
  const query = forceRefresh ? '?refresh=1' : ''
  const response = await fetch(`/api/dashboard${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      payload.error || `Failed to load student data (HTTP ${response.status}).`
    )
  }

  return payload
}
