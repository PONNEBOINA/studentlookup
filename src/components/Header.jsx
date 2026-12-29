import { ArrowLeft, PanelLeftClose, PanelLeftOpen, RefreshCw, UserCheck } from 'lucide-react'
import { formatSyncTime } from '../services/studentService'

const SECTION_TITLES = {
  dashboard: 'MRU – Student Performance Portal',
  search: 'Student Search',
  attendance: 'Attendance Overview',
  headcount: 'Campus Headcount',
  examinations: 'Examination Results',
  events: 'Events & Activities',
}

export default function Header({
  activeSection,
  selectedStudent,
  syncedAt,
  isRefreshing,
  canGoBack,
  isSidebarCollapsed,
  onGoBack,
  onToggleSidebar,
  onRefresh,
  onEnterParentView,
}) {
  const title = SECTION_TITLES[activeSection] || 'MRU – Student Performance Portal'

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 print:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          aria-label={isSidebarCollapsed ? 'Open sidebar' : 'Close sidebar'}
          title={isSidebarCollapsed ? 'Open sidebar' : 'Close sidebar'}
        >
          {isSidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        {canGoBack && (
          <button
            type="button"
            onClick={onGoBack}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            title="Go back to previous tab"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Back</span>
          </button>
        )}

        <div className="ml-1 min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
            {title}
          </h1>
          {selectedStudent && activeSection !== 'dashboard' && activeSection !== 'headcount' && (
            <p className="truncate text-[11px] text-slate-500">
              {selectedStudent.name} ·{' '}
              <span className="tabular-nums">{selectedStudent.rollNumber}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {syncedAt && (
          <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 tabular-nums md:inline-flex">
            Synced {formatSyncTime(syncedAt)}
          </span>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          title="Sync latest data from Google Sheets"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        {selectedStudent && (
          <button
            type="button"
            onClick={onEnterParentView}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 text-xs font-medium text-white shadow-xs transition-all hover:from-blue-700 hover:to-indigo-700"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Parent View</span>
          </button>
        )}
      </div>
    </header>
  )
}
