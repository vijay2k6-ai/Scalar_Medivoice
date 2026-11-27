import { CheckCircle2, Loader2, Mic, Send, Square, UserPlus, AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { useAudioRecorder } from '../hooks/useAudioRecorder'
import { api } from '../services/api'
import type { LanguageOption, Patient } from '../types'

interface RegistrationPageProps {
  languages: LanguageOption[]
  onPatientSaved?: (patient: Patient) => void
}

type StepField =
  | 'name'
  | 'age'
  | 'preferred_language'
  | 'contact'
  | 'symptoms'
  | 'symptom_duration'
  | 'allergies'
  | 'medical_history'

const STEPS: { field: StepField; question: string; placeholder: string }[] = [
  { field: 'name', question: 'What is the patient’s full name?', placeholder: 'e.g., Ramesh Kumar' },
  { field: 'age', question: 'How old is the patient (in years)?', placeholder: 'e.g., 45' },
  {
    field: 'preferred_language',
    question: 'What is the patient’s preferred language?',
    placeholder: 'e.g., Hindi, Tamil, English',
  },
  {
    field: 'contact',
    question: 'What is a phone number or contact method? (Optional)',
    placeholder: 'e.g., +91-98XXX-XXXXX or "skip"',
  },
  {
    field: 'symptoms',
    question: 'What symptoms is the patient experiencing today?',
    placeholder: 'Describe main symptoms...',
  },
  {
    field: 'symptom_duration',
    question: 'How long have these symptoms been present?',
    placeholder: 'e.g., 3 days, 2 weeks',
  },
  {
    field: 'allergies',
    question: 'Does the patient have any known medicine or food allergies?',
    placeholder: 'e.g., Penicillin, or "None reported"',
  },
  {
    field: 'medical_history',
    question: 'Any relevant past medical history or ongoing conditions?',
    placeholder: 'e.g., Diabetes, Hypertension, or "None"',
  },
]

export function RegistrationPage({ languages, onPatientSaved }: RegistrationPageProps) {
  const [stepIdx, setStepIdx] = useState(0)
  const [inputLang, setInputLang] = useState('hi-IN')
  const [answerText, setAnswerText] = useState('')
  const [followup, setFollowup] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedPatient, setSavedPatient] = useState<Patient | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    age: '',
    preferred_language: 'hi-IN',
    contact: '',
    symptoms: '',
    symptom_duration: '',
    allergies: '',
    medical_history: '',
    original_statement: '',
    translated_statement: '',
  })

  const recorder = useAudioRecorder()
  const isReviewStep = stepIdx >= STEPS.length
  const currentStep = STEPS[stepIdx]

  const processAnswer = async (rawText: string) => {
    if (!currentStep) return
    setBusy(true)
    setError(null)
    setFollowup(null)
    try {
      const res = await api.extractRegistrationStep(currentStep.field, rawText, inputLang)
      if (res.needs_followup) {
        setFollowup(res.followup_prompt || 'Please provide a clearer answer.')
        setBusy(false)
        return
      }
      setFormData((prev) => ({
        ...prev,
        [currentStep.field]: res.value !== null ? String(res.value) : '',
        ...(currentStep.field === 'symptoms'
          ? {
              original_statement: res.original_input,
              translated_statement: res.translated_english,
            }
          : {}),
      }))
      setAnswerText('')
      setStepIdx((i) => i + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process response.')
    } finally {
      setBusy(false)
    }
  }

  const handleVoiceAnswer = async () => {
    if (recorder.isRecording) {
      const blob = await recorder.stopRecording()
      if (!blob) return
      setBusy(true)
      try {
        const sttRes = await api.stt(blob, inputLang)
        setAnswerText(sttRes.transcript)
        await processAnswer(sttRes.transcript)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Speech recognition failed.')
        setBusy(false)
      }
    } else {
      await recorder.startRecording()
    }
  }

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) {
      setError('Patient name is required.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await api.createPatient({
        name: formData.name.trim(),
        age: formData.age ? Number(formData.age) : null,
        preferred_language: formData.preferred_language || 'hi-IN',
        contact: formData.contact.trim(),
        symptoms: formData.symptoms.trim(),
        symptom_duration: formData.symptom_duration.trim(),
        allergies: formData.allergies.trim(),
        medical_history: formData.medical_history.trim(),
        original_statement: formData.original_statement,
        translated_statement: formData.translated_statement,
      })
      setSavedPatient(res.patient)
      onPatientSaved?.(res.patient)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save patient.')
    } finally {
      setBusy(false)
    }
  }

  const resetForm = () => {
    setStepIdx(0)
    setSavedPatient(null)
    setFollowup(null)
    setError(null)
    setFormData({
      name: '',
      age: '',
      preferred_language: 'hi-IN',
      contact: '',
      symptoms: '',
      symptom_duration: '',
      allergies: '',
      medical_history: '',
      original_statement: '',
      translated_statement: '',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Guided Patient Registration</h2>
          <p className="text-sm text-slate-600">
            One question at a time using voice or text, with manual review before saving to SQLite.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Spoken/Input Language:</label>
          <select
            value={inputLang}
            onChange={(e) => setInputLang(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
          <span>
            {isReviewStep
              ? 'Final Confirmation & Manual Edit'
              : `Step ${stepIdx + 1} of ${STEPS.length}`}
          </span>
          <span>{Math.min(100, Math.round((stepIdx / STEPS.length) * 100))}% complete</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-teal-600 transition-all"
            style={{ width: `${Math.min(100, (stepIdx / STEPS.length) * 100)}%` }}
          />
        </div>
      </div>

      {savedPatient ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 space-y-4">
          <div className="flex items-center gap-3 text-emerald-900">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            <div>
              <h3 className="text-lg font-bold">Patient Registration Saved</h3>
              <p className="text-sm text-emerald-800">
                {savedPatient.name} (ID #{savedPatient.id}) has been saved to SQLite.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Register Another Patient
          </button>
        </div>
      ) : !isReviewStep && currentStep ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
              <UserPlus className="h-3.5 w-3.5" />
              Question {stepIdx + 1}
            </span>
            <h3 className="text-xl font-semibold text-slate-900 pt-1">{currentStep.question}</h3>
          </div>

          {followup && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {followup}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleVoiceAnswer}
              disabled={busy}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition ${
                recorder.isRecording
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : recorder.isRecording ? (
                <Square className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
              <span>{recorder.isRecording ? 'Stop & Submit Voice' : 'Answer by Voice'}</span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (answerText.trim()) processAnswer(answerText)
              }}
              className="flex-1 flex gap-2"
            >
              <input
                type="text"
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder={currentStep.placeholder}
                className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={!answerText.trim() || busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>Next</span>
              </button>
            </form>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              className="text-slate-600 hover:text-slate-900 disabled:opacity-40"
            >
              ← Previous Question
            </button>
            <button
              type="button"
              onClick={() => setStepIdx(STEPS.length)}
              className="font-medium text-teal-700 hover:underline"
            >
              Jump to Manual Review Form →
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleConfirmSave}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              Confirm & Edit Patient Information
            </h3>
            <button
              type="button"
              onClick={() => setStepIdx(0)}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Restart Guided Flow
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Patient Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Age</label>
              <input
                type="number"
                min={0}
                max={130}
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Preferred Language
              </label>
              <select
                value={formData.preferred_language}
                onChange={(e) =>
                  setFormData({ ...formData, preferred_language: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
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
                Contact Information
              </label>
              <input
                type="text"
                value={formData.contact}
                onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Reported Symptoms
              </label>
              <textarea
                rows={2}
                value={formData.symptoms}
                onChange={(e) => setFormData({ ...formData, symptoms: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Symptom Duration
              </label>
              <input
                type="text"
                value={formData.symptom_duration}
                onChange={(e) => setFormData({ ...formData, symptom_duration: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Known Allergies
              </label>
              <input
                type="text"
                value={formData.allergies}
                onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Relevant Medical History
              </label>
              <textarea
                rows={2}
                value={formData.medical_history}
                onChange={(e) => setFormData({ ...formData, medical_history: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Confirm & Save Registration'}
            </button>
          </div>
        </form>
      )}

      {(error || recorder.micError) && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error || recorder.micError}</span>
        </div>
      )}
    </div>
  )
}
