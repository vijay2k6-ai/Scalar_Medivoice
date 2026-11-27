import { useCallback, useEffect, useState } from 'react'
import { Layout } from './components/Layout'
import { AppointmentsPage } from './pages/AppointmentsPage'
import { DashboardPage } from './pages/DashboardPage'
import { DoctorDashboardPage } from './pages/DoctorDashboardPage'
import { EmergencyPage } from './pages/EmergencyPage'
import { GuidancePage } from './pages/GuidancePage'
import { HistoryPage } from './pages/HistoryPage'
import { RegistrationPage } from './pages/RegistrationPage'
import { SettingsPage } from './pages/SettingsPage'
import { VoiceWorkspacePage } from './pages/VoiceWorkspacePage'
import { WelcomePage } from './pages/WelcomePage'
import { api } from './services/api'
import type { LanguageOption, PageId, SystemStatus } from './types'

const FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'en-IN', name: 'English (India)', native: 'English', tts_speaker: 'shubh' },
  { code: 'hi-IN', name: 'Hindi', native: 'हिन्दी', tts_speaker: 'shubh' },
  { code: 'bn-IN', name: 'Bengali', native: 'বাংলা', tts_speaker: 'shubh' },
  { code: 'ta-IN', name: 'Tamil', native: 'தமிழ்', tts_speaker: 'shubh' },
  { code: 'te-IN', name: 'Telugu', native: 'తెలుగు', tts_speaker: 'shubh' },
]

function App() {
  const [page, setPage] = useState<PageId>('welcome')
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [languages, setLanguages] = useState<LanguageOption[]>(FALLBACK_LANGUAGES)
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null)
  const [emergencyContact, setEmergencyContact] = useState<{ number: string; hospital: string }>({
    number: '112 / +91-1800-000-911 (Demo)',
    hospital: 'MediVoice Demo General Hospital — Emergency Desk',
  })

  const refreshStatus = useCallback(() => {
    api
      .getStatus()
      .then(setStatus)
      .catch(() => {})
    api
      .getSettings()
      .then((res) => {
        setEmergencyContact({
          number: res.settings.emergency_contact_number,
          hospital: res.settings.emergency_hospital_name,
        })
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshStatus()
    api
      .getLanguages()
      .then((res) => {
        if (res.languages?.length) setLanguages(res.languages)
      })
      .catch(() => {})
  }, [refreshStatus])

  const openConversationInVoice = (convId: number | null) => {
    setActiveConversationId(convId)
    setPage('voice')
  }

  return (
    <Layout currentPage={page} onNavigate={setPage} status={status}>
      {page === 'welcome' && <WelcomePage onNavigate={setPage} status={status} />}
      {page === 'dashboard' && <DashboardPage onNavigate={setPage} status={status} />}
      {page === 'voice' && (
        <VoiceWorkspacePage
          languages={languages}
          status={status}
          activeConversationId={activeConversationId}
          onConversationChange={setActiveConversationId}
        />
      )}
      {page === 'register' && <RegistrationPage languages={languages} />}
      {page === 'appointments' && <AppointmentsPage />}
      {page === 'emergency' && (
        <EmergencyPage
          languages={languages}
          emergencyNumber={emergencyContact.number}
          hospitalName={emergencyContact.hospital}
        />
      )}
      {page === 'guidance' && <GuidancePage languages={languages} />}
      {page === 'doctor' && <DoctorDashboardPage onNavigate={setPage} />}
      {page === 'history' && <HistoryPage onOpenInVoice={openConversationInVoice} />}
      {page === 'settings' && (
        <SettingsPage
          languages={languages}
          status={status}
          onStatusRefresh={refreshStatus}
        />
      )}
    </Layout>
  )
}

export default App
