import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import Dashboard from './pages/Dashboard'
import StudentDetails from './pages/StudentDetails'
import { fetchDashboardSnapshot } from './services/api'
import { findStudentByRollNumber } from './services/studentService'

export default function App() {
  const [activeSection, setActiveSection] = useState('dashboard')
  const [sectionHistory, setSectionHistory] = useState([])
  const [isParentView, setIsParentView] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  const navigateTo = useCallback(
    (nextSection) => {
      if (nextSection === activeSection) return
      setSectionHistory((prev) => [...prev, activeSection])
      setActiveSection(nextSection)
    },
    [activeSection]
  )

  const handleGoBack = useCallback(() => {
    setSectionHistory((prev) => {
      if (prev.length === 0) return prev
      const previous = prev[prev.length - 1]
      setActiveSection(previous)
      return prev.slice(0, -1)
    })
  }, [])

  const handleToggleSidebar = useCallback(() => {
    if (window.innerWidth < 1024) {
      setIsSidebarOpen((prev) => !prev)
    } else {
      setIsSidebarCollapsed((prev) => !prev)
    }
  }, [])

  const [selectedSemester, setSelectedSemester] = useState(1)
  const [snapshot, setSnapshot] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [selectedRoll, setSelectedRoll] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchError, setSearchError] = useState('')

  const loadData = useCallback(
    async ({ forceRefresh = false, silent = false, semester = selectedSemester } = {}) => {
      try {
        if (silent) {
          setIsRefreshing(true)
        } else {
          setIsLoading(true)
        }
        setLoadError('')

        const data = await fetchDashboardSnapshot({ forceRefresh, semester })
        setSnapshot(data)

        setSelectedRoll((prev) => {
          if (prev && data.students?.some((s) => s.rollNumber === prev)) {
            return prev
          }
          return data.students?.[0]?.rollNumber || ''
        })
      } catch (err) {
        setLoadError(err.message || 'Unable to fetch data from the Google Sheets API.')
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
    },
    [selectedSemester]
  )

  const handleSemesterChange = useCallback((nextSemester) => {
    const sem = nextSemester === 2 ? 2 : 1
    setSelectedSemester(sem)
    // Clear previous semester snapshot so stale attendance is never displayed
    setSnapshot(null)
    setLoadError('')
  }, [])

  // Initial fetch on mount
  useEffect(() => {
    loadData()
  }, [loadData])

  // Automatic periodic refresh using backend sync interval (default 60s)
  useEffect(() => {
    const intervalMs = snapshot?.syncIntervalMs || 60000
    const id = setInterval(() => {
      loadData({ silent: true })
    }, intervalMs)
    return () => clearInterval(id)
  }, [snapshot?.syncIntervalMs, loadData])

  const allStudents = snapshot?.students || []
  const selectedStudent = selectedRoll
    ? findStudentByRollNumber(allStudents, selectedRoll)
    : null

  const handleSearch = (rawQuery) => {
    const trimmed = String(rawQuery ?? '').trim()
    if (!trimmed) {
      setSearchError('Please enter a Roll Number to search.')
      return
    }
    const match = findStudentByRollNumber(allStudents, trimmed)
    if (!match) {
      setSearchError(`No student record found for Roll Number "${trimmed.toUpperCase()}".`)
      return
    }
    setSearchError('')
    setSelectedRoll(match.rollNumber)
    setSearchQuery(match.rollNumber)
  }

  const handleClearSearch = () => {
    setSearchQuery('')
    setSearchError('')
    setSelectedRoll('')
  }

  const handleSelectStudent = (student) => {
    setSelectedRoll(student.rollNumber)
    setSearchQuery(student.rollNumber)
    setSearchError('')
    navigateTo('dashboard')
  }

  if (isParentView) {
    return (
      <StudentDetails
        mode="parent"
        student={selectedStudent}
        meta={snapshot?.meta}
        sectionSummary={snapshot?.sectionSummary || []}
        onExitParentView={() => setIsParentView(false)}
      />
    )
  }

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/20 to-indigo-50/20 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={navigateTo}
        isOpen={isSidebarOpen}
        isCollapsed={isSidebarCollapsed}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeSection={activeSection}
          selectedStudent={selectedStudent}
          semester={selectedSemester}
          onSemesterChange={handleSemesterChange}
          syncedAt={snapshot?.syncedAt}
          isRefreshing={isRefreshing}
          canGoBack={sectionHistory.length > 0}
          isSidebarCollapsed={isSidebarCollapsed}
          onGoBack={handleGoBack}
          onToggleSidebar={handleToggleSidebar}
          onRefresh={() => loadData({ forceRefresh: true, silent: true, semester: selectedSemester })}
          onEnterParentView={() => setIsParentView(true)}
        />

        <main key={activeSection} className="animate-fade-in flex-1 px-4 py-4 sm:px-6 sm:py-5">
          {isLoading ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Syncing Google Sheets…
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Fetching student details, attendance percentages, and marks (read-only).
              </p>
            </div>
          ) : loadError && !snapshot ? (
            <div className="mx-auto max-w-2xl rounded-xl border border-rose-200 bg-white p-6 shadow-xs">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900">
                    Unable to Load Live Sheet Data
                  </h2>
                  <p className="mt-1 text-sm text-rose-700">{loadError}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    Start the read-only backend with{' '}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                      npm run server
                    </code>{' '}
                    after filling in your{' '}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                      .env
                    </code>{' '}
                    file (copied from{' '}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                      .env.example
                    </code>
                    ).
                  </p>
                  <button
                    type="button"
                    onClick={() => loadData({ forceRefresh: true })}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0f1e36] px-4 py-2 text-xs font-medium text-white hover:bg-[#162a4a]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry Sync</span>
                  </button>
                </div>
              </div>
            </div>
          ) : activeSection === 'dashboard' ? (
            <Dashboard
              searchQuery={searchQuery}
              onSearchQueryChange={(val) => {
                setSearchQuery(val)
                if (searchError) setSearchError('')
              }}
              onSearch={handleSearch}
              onClearSearch={handleClearSearch}
              searchError={searchError}
              student={selectedStudent}
              meta={snapshot?.meta}
              partialDayNotifications={snapshot?.partialDayNotifications || []}
              onSelectNotificationRoll={(roll) => {
                setSelectedRoll(roll)
                setSearchQuery(roll)
                setSearchError('')
                navigateTo('attendance')
              }}
              onNavigate={navigateTo}
            />
          ) : (
            <StudentDetails
              mode={activeSection}
              student={selectedStudent}
              allStudents={allStudents}
              meta={snapshot?.meta}
              sectionSummary={snapshot?.sectionSummary || []}
              dailyHeadcount={snapshot?.dailyHeadcount || []}
              sem2Dashboard={snapshot?.sem2Dashboard || null}
              searchQuery={searchQuery}
              onSearchQueryChange={(val) => {
                setSearchQuery(val)
                if (searchError) setSearchError('')
              }}
              onSearch={handleSearch}
              onClearSearch={handleClearSearch}
              searchError={searchError}
              onSelectStudent={handleSelectStudent}
              onOpenSearch={() => navigateTo('search')}
            />
          )}
        </main>
      </div>
    </div>
  )
}
