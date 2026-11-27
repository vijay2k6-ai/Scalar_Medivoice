import { AlertTriangle, Mic, PhoneCall, Send, ShieldAlert, Square } from 'lucide-react'
import { useState } from 'react'
import { useAudioRecorder } from '../hooks/useAudioRecorder'
import { api } from '../services/api'
import type { EmergencyReportResponse, LanguageOption } from '../types'

interface EmergencyPageProps {
  languages: LanguageOption[]
  emergencyNumber?: string
  hospitalName?: string
}

export function EmergencyPage({
  languages,
  emergencyNumber = '112 / +91-1800-000-911 (Demo)',
  hospitalName = 'MediVoice Demo General Hospital — Emergency Desk',
}: EmergencyPageProps) {
  const [patientName, setPatientName] = useState('')
  const [sourceLang, setSourceLang] = useState('hi-IN')
  const [targetLang, setTargetLang] = useState('en-IN')
  const [symptomsText, setSymptomsText] = useState('')
  const [allergies, setAllergies] = useState('')
  const [result, setResult] = useState<EmergencyReportResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const recorder = useAudioRecorder()

  const submitReport = async (textToSubmit: string) => {
    if (!textToSubmit.trim()) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.reportEmergency({
        symptoms_text: textToSubmit.trim(),
        source_language: sourceLang,
        target_language: targetLang,
        known_allergies: allergies.trim(),
        patient_name: patientName.trim(),
      })
      setResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Emergency translation failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleVoice = async () => {
    if (recorder.isRecording) {
      const blob = await recorder.stopRecording()
      if (!blob) return
      setBusy(true)
      try {
        const sttRes = await api.stt(blob, sourceLang)
        setSymptomsText(sttRes.transcript)
        await submitReport(sttRes.transcript)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Voice capture failed.')
        setBusy(false)
      }
    } else {
      await recorder.startRecording()
    }
  }

  return (
    <div className="space-y-6">
      {/* Immediate Emergency Banner — Never Delayed by AI */}
      <div className="rounded-2xl border-2 border-red-600 bg-red-600 p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-8 w-8 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">
                Emergency Communication Assistance
              </h2>
              <p className="mt-1 text-sm text-red-100 leading-relaxed">
                If someone has chest pain, trouble breathing, severe bleeding, or is unconscious,
                <strong> do not wait for translation</strong> — call local emergency services
                immediately.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-white/15 border border-white/30 px-4 py-3 text-left shrink-0">
            <p className="text-[11px] uppercase tracking-wide text-red-100 font-semibold">
              Configured Demo Emergency Contact
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-base font-bold">
              <PhoneCall className="h-4 w-4" />
              <span>{emergencyNumber}</span>
            </p>
            <p className="text-xs text-red-100">{hospitalName}</p>
          </div>
        </div>
      </div>

      {/* Rapid Input Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Patient Name (Optional)
            </label>
            <input
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Name if known"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Patient Language
            </label>
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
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
              Responder Language
            </label>
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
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

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Known Allergies (Highlighted for Responders)
          </label>
          <input
            type="text"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            placeholder="e.g., Penicillin, Sulfa drugs, Peanuts"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Urgent Symptoms (Speak or Type)
          </label>
          <textarea
            rows={3}
            value={symptomsText}
            onChange={(e) => setSymptomsText(e.target.value)}
            placeholder="Describe what is happening right now..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleVoice}
            disabled={busy}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition ${
              recorder.isRecording ? 'bg-slate-900' : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {recorder.isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{recorder.isRecording ? 'Stop & Translate' : 'Speak Urgent Symptoms'}</span>
          </button>

          <button
            type="button"
            onClick={() => submitReport(symptomsText)}
            disabled={!symptomsText.trim() || busy}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>{busy ? 'Translating...' : 'Translate for Care Team'}</span>
          </button>
        </div>

        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>

      {/* Translated Output */}
      {result && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          {result.urgent_indicators_detected && (
            <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold">
                  Potentially Urgent Keywords Highlighted (Not a Medical Diagnosis)
                </p>
                <p className="text-xs mt-0.5">
                  Matched indicators: {result.matched_indicators.join(', ')}. Please contact{' '}
                  <strong>{result.emergency_contact_number}</strong> immediately.
                </p>
              </div>
            </div>
          )}

          {result.has_allergies_noted && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <span className="font-bold">Allergy Alert: </span>
              <span>{result.translated_allergies || result.known_allergies}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500 mb-1">
                Original Statement ({result.source_language})
              </p>
              <p className="text-sm text-slate-900">{result.original_text}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
              <p className="text-xs font-semibold uppercase text-red-700 mb-1">
                Translated for Responder ({result.target_language})
              </p>
              <p className="text-sm font-semibold text-slate-900">{result.translated_text}</p>
            </div>
          </div>

          <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
            {result.safety_disclaimer}
          </p>
        </div>
      )}
    </div>
  )
}
