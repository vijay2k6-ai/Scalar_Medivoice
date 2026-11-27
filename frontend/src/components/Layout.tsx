import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calendar,
  History,
  Home,
  LayoutDashboard,
  Menu,
  MessageSquareHeart,
  Settings,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { PageId, SystemStatus } from '../types'

interface LayoutProps {
  currentPage: PageId
  onNavigate: (page: PageId) => void
  status: SystemStatus | null
  children: React.ReactNode
}

const NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'welcome', label: 'Welcome', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'voice', label: 'Voice Translate', icon: MessageSquareHeart },
  { id: 'register', label: 'Patient Registration', icon: UserPlus },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'emergency', label: 'Emergency Help', icon: AlertTriangle },
  { id: 'guidance', label: 'Hospital Guidance', icon: BookOpen },
  { id: 'doctor', label: 'Doctor Dashboard', icon: Stethoscope },
  { id: 'history', label: 'Conversation History', icon: History },
  { id: 'settings', label: 'Settings & Mode', icon: Settings },
]

export function Layout({ currentPage, onNavigate, status, children }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleNav = (id: PageId) => {
    onNavigate(id)
    setMobileOpen(false)
  }

  const isDemo = status?.active_mode !== 'live'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 text-white shadow-sm">
        <button
          type="button"
          onClick={() => handleNav('welcome')}
          className="flex items-center gap-2 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500 text-white">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-sm font-bold tracking-tight">MediVoice AI</span>
            <span className="block text-[11px] text-slate-300">
              {isDemo ? 'Demo Mode' : 'Live AI Mode'}
            </span>
          </div>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNav('emergency')}
            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            Emergency
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-20 bg-slate-950/50" onClick={() => setMobileOpen(false)}>
          <nav
            className="w-72 bg-slate-900 text-slate-100 h-full p-4 pt-16 space-y-1 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = currentPage === item.id
              const isEmergency = item.id === 'emergency'
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? isEmergency
                        ? 'bg-red-600 text-white'
                        : 'bg-teal-600 text-white'
                      : isEmergency
                        ? 'text-red-300 hover:bg-red-950/60'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="p-5 border-b border-slate-800">
          <button
            type="button"
            onClick={() => handleNav('welcome')}
            className="flex items-center gap-3 text-left w-full group"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 text-white shadow-sm group-hover:bg-teal-400 transition">
              <Activity className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">MediVoice AI</h1>
              <p className="text-xs text-slate-400">Every Language Deserves Healthcare</p>
            </div>
          </button>
        </div>

        {/* Mode Status Banner */}
        <div className="px-4 pt-4">
          <button
            type="button"
            onClick={() => handleNav('settings')}
            className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium border transition ${
              isDemo
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200 hover:bg-amber-500/20'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/20'
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  isDemo ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
              {isDemo ? 'Demo Mode (Simulated)' : 'Live AI Mode (Sarvam)'}
            </span>
            <span className="text-[11px] opacity-80">Configure</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = currentPage === item.id
            const isEmergency = item.id === 'emergency'
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? isEmergency
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-teal-600 text-white shadow-sm'
                    : isEmergency
                      ? 'text-red-300 hover:bg-red-950/60 hover:text-red-200'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed">
          <p className="font-medium text-slate-300">Safety Notice</p>
          <p>Communication & workflow aid only. Not a diagnostic or prescribing tool.</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:pl-72">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  )
}
