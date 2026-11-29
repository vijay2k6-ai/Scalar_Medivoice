import { CheckCircle2, Info, Settings as SettingsIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../services/api'
import type { AppSettings, LanguageOption, SystemStatus } from '../types'

interface SettingsPageProps {
  languages: LanguageOption[]
  status: SystemStatus | null
  onStatusRefresh: () => void
}

export function SettingsPage({ languages, status, onStatusRefresh }: SettingsPageProps) {
  const [settings, setSettings] = useState<AppSettings>({
    mode_preference: 'demo',
    default_patient_lang: 'hi-IN',
    default_doctor_lang: 'en-IN',
    emergency_contact_number: '112 / +91-1800-000-911 (Demo)',
    emergency_hospital_name: 'MediVoice Demo General Hospital — Emergency Desk',
  })
  const [sarvamConfigured, setSarvamConfigured] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    api.getSettings().then((res) => {
      setSettings(res.settings)
      setSarvamConfigured(res.sarvam_configured)
    })
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaved(false)
    await api.updateSettings(settings)
    setSaved(true)
    onStatusRefresh()
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Settings, Mode & Language Preferences</h2>
        <p className="text-sm text-slate-600">
          Configure Demo Mode vs Live Sarvam AI Mode, default languages, and emergency demo
          contacts.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
      >
        <div className="flex items-center gap-2 text-slate-900 font-semibold">
          <SettingsIcon className="h-5 w-5 text-teal-600" />
          <h3>AI Execution Mode</h3>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
          <p>
            <strong>Backend SARVAM_API_KEY status:</strong>{' '}
            {sarvamConfigured ? 'Configured on backend' : 'Not configured (Demo Mode active)'}
          </p>
          <p>
            <strong>Active runtime mode:</strong>{' '}
            {status?.active_mode === 'live' ? 'Live AI Mode (Sarvam AI)' : 'Demo Mode (Simulated)'}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Mode Preference
          </label>
          <select
            value={settings.mode_preference}
            onChange={(e) =>
              setSettings({
                ...settings,
                mode_preference: e.target.value as AppSettings['mode_preference'],
              })
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
          >
            <option value="demo">Demo Mode (Default — Simulated responses, no external API calls)</option>
            <option value="auto">Auto (Defaults to Demo Mode to conserve API credits)</option>
            <option value="live" disabled={!sarvamConfigured}>
              Live AI Mode (Explicit opt-in — consumes Sarvam API credits)
            </option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Patient Language
            </label>
            <select
              value={settings.default_patient_lang}
              onChange={(e) =>
                setSettings({ ...settings, default_patient_lang: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Doctor Language
            </label>
            <select
              value={settings.default_doctor_lang}
              onChange={(e) => setSettings({ ...settings, default_doctor_lang: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Demo Emergency Contact Number
            </label>
            <input
              type="text"
              value={settings.emergency_contact_number}
              onChange={(e) =>
                setSettings({ ...settings, emergency_contact_number: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Demo Emergency Facility Name
            </label>
            <input
              type="text"
              value={settings.emergency_hospital_name}
              onChange={(e) =>
                setSettings({ ...settings, emergency_hospital_name: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Save Preferences
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Saved to SQLite
            </span>
          )}
        </div>
      </form>

      {/* Wispr Flow Honest Integration Note */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 space-y-1 leading-relaxed">
          <p className="font-semibold text-slate-900">Voice Architecture & Wispr Flow Note</p>
          <p>
            {status?.wispr_flow.reason ||
              'Wispr Flow Developer API requires gated organization approval. MediVoice AI uses browser MediaRecorder voice capture paired with Sarvam AI (STT, Translation, TTS) on the backend.'}
          </p>
        </div>
      </div>
    </div>
  )
}
