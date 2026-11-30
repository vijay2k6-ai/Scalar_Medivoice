import {
  ArrowLeftRight,
  Loader2,
  Mic,
  PlusCircle,
  Send,
  Square,
  User,
  Stethoscope,
  AlertCircle,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioPlayerButton } from '../components/AudioPlayerButton'
import { getDemoQuickSamples } from '../data/demoSamples'
import { MAX_RECORDING_SECONDS, useAudioRecorder } from '../hooks/useAudioRecorder'
import { api } from '../services/api'
import type { ConversationMessage, LanguageOption, SystemStatus } from '../types'

const LIVE_CONFIRM_STORAGE_KEY = 'medivoice_live_confirmed'
const MAX_TRANSLATE_CHARS = 500

interface VoiceWorkspacePageProps {
  languages: LanguageOption[]
  status: SystemStatus | null
  activeConversationId: number | null
  onConversationChange: (id: number | null) => void
}

export function VoiceWorkspacePage({
  languages,
  status,
  activeConversationId,
  onConversationChange,
}: VoiceWorkspacePageProps) {
  const [patientLang, setPatientLang] = useState('hi-IN')
  const [doctorLang, setDoctorLang] = useState('en-IN')
  const [activeSpeaker, setActiveSpeaker] = useState<'patient' | 'doctor'>('patient')
  const [messages, setMessages] = useState<ConversationMessage[]>([])
  const [textInput, setTextInput] = useState('')
  const [processingState, setProcessingState] = useState<'idle' | 'processing' | 'speaking'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [demoNote, setDemoNote] = useState<string | null>(null)
  const [limitNotice, setLimitNotice] = useState<string | null>(null)
  const [showLiveConfirm, setShowLiveConfirm] = useState(false)
  const liveConfirmResolveRef = useRef<((confirmed: boolean) => void) | null>(null)
  const autoStoppingRef = useRef(false)

  const recorder = useAudioRecorder()

  const confirmLiveCreditUse = useCallback((): Promise<boolean> => {
    if (status?.active_mode !== 'live') return Promise.resolve(true)
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(LIVE_CONFIRM_STORAGE_KEY) === '1') {
      return Promise.resolve(true)
    }
    return new Promise((resolve) => {
      liveConfirmResolveRef.current = resolve
      setShowLiveConfirm(true)
    })
  }, [status?.active_mode])

  const handleLiveConfirmChoice = (accepted: boolean) => {
    setShowLiveConfirm(false)
    if (accepted && typeof window !== 'undefined') {
      window.sessionStorage.setItem(LIVE_CONFIRM_STORAGE_KEY, '1')
    }
    if (liveConfirmResolveRef.current) {
      liveConfirmResolveRef.current(accepted)
      liveConfirmResolveRef.current = null
    }
  }

  useEffect(() => {
    if (!activeConversationId) return
    let cancelled = false
    api
      .getConversation(activeConversationId)
      .then((res) => {
        if (cancelled) return
        setMessages(res.messages)
        setPatientLang(res.conversation.patient_language)
        setDoctorLang(res.conversation.doctor_language)
      })
      .catch(() => {
        // ignore if deleted
      })
    return () => {
      cancelled = true
    }
  }, [activeConversationId])

  const sourceLang = activeSpeaker === 'patient' ? patientLang : doctorLang
  const targetLang = activeSpeaker === 'patient' ? doctorLang : patientLang

  const submitRecordedAudio = useCallback(async () => {
    const recordedDuration = recorder.durationSec
    const blob = await recorder.stopRecording()
    if (!blob) {
      setError('No audio recorded. Please try again or use text input.')
      return
    }
    const confirmed = await confirmLiveCreditUse()
    if (!confirmed) {
      setProcessingState('idle')
      return
    }
    setProcessingState('processing')
    try {
      const res = await api.voiceTurnAudio({
        audio: blob,
        speaker: activeSpeaker,
        source_language: sourceLang,
        target_language: targetLang,
        conversation_id: activeConversationId,
        generate_audio: false,
        duration_seconds: recordedDuration,
      })
      onConversationChange(res.message.conversation_id)
      setMessages((prev) => [...prev, res.message])
      setDemoNote(res.stt_note ?? res.demo_note ?? null)
      if (res.translation_error) {
        setError(`Translation failed: ${res.translation_error}. Showing original recognized text.`)
      }
      setProcessingState('idle')
    } catch (err) {
      setProcessingState('idle')
      setError(err instanceof Error ? err.message : 'Voice processing failed.')
    }
  }, [
    activeConversationId,
    activeSpeaker,
    confirmLiveCreditUse,
    onConversationChange,
    recorder,
    sourceLang,
    targetLang,
  ])

  useEffect(() => {
    if (!recorder.isRecording) {
      autoStoppingRef.current = false
      return
    }
    if (recorder.durationSec >= MAX_RECORDING_SECONDS && !autoStoppingRef.current) {
      autoStoppingRef.current = true
      setLimitNotice(
        `Maximum ${MAX_RECORDING_SECONDS}-second recording limit reached. Recording stopped automatically.`,
      )
      void submitRecordedAudio()
    }
  }, [recorder.durationSec, recorder.isRecording, submitRecordedAudio])

  const handleMicToggle = async () => {
    if (processingState === 'processing') return
    setError(null)
    setDemoNote(null)
    setLimitNotice(null)
    if (recorder.isRecording) {
      await submitRecordedAudio()
    } else {
      await recorder.startRecording()
    }
  }

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault()
    if (processingState === 'processing') return
    const trimmed = textInput.trim()
    if (!trimmed) return
    if (trimmed.length > MAX_TRANSLATE_CHARS) {
      setError(`Message exceeds ${MAX_TRANSLATE_CHARS}-character limit.`)
      return
    }
    setError(null)
    setDemoNote(null)
    const confirmed = await confirmLiveCreditUse()
    if (!confirmed) return
    setProcessingState('processing')
    try {
      const res = await api.voiceTurnText({
        conversation_id: activeConversationId,
        speaker: activeSpeaker,
        text: trimmed,
        source_language: sourceLang,
        target_language: targetLang,
        generate_audio: false,
      })
      onConversationChange(res.message.conversation_id)
      setMessages((prev) => [...prev, res.message])
      setTextInput('')
      setDemoNote(res.demo_note ?? null)
      if (res.translation_error) {
        setError(`Translation failed: ${res.translation_error}. Showing original text.`)
      }
      setProcessingState('idle')
    } catch (err) {
      setProcessingState('idle')
      setError(err instanceof Error ? err.message : 'Translation failed.')
    }
  }

  const startNewSession = () => {
    onConversationChange(null)
    setMessages([])
    setError(null)
    setDemoNote(null)
    setLimitNotice(null)
  }

  const getLangName = (code: string) =>
    languages.find((l) => l.code === code)?.name || code

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Two-Way Multilingual Voice Consultation
          </h2>
          <p className="text-sm text-slate-600">
            Select patient and doctor languages, choose who is speaking, and speak or type.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewSession}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-teal-500 hover:text-teal-700 self-start"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Language & Speaker Control Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Patient Preferred Language
            </label>
            <select
              value={patientLang}
              onChange={(e) => setPatientLang(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.native})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setPatientLang(doctorLang)
              setDoctorLang(patientLang)
            }}
            aria-label="Swap patient and doctor languages"
            className="hidden md:inline-flex items-center justify-center rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-100"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Doctor Preferred Language
            </label>
            <select
              value={doctorLang}
              onChange={(e) => setDoctorLang(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.native})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Speaker Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Current Speaker:</span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSpeaker('patient')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  activeSpeaker === 'patient'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <User className="h-4 w-4" />
                <span>Patient ({getLangName(patientLang)})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSpeaker('doctor')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  activeSpeaker === 'doctor'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Stethoscope className="h-4 w-4" />
                <span>Doctor ({getLangName(doctorLang)})</span>
              </button>
            </div>
          </div>

          <span className="text-xs font-medium text-slate-500">
            {status?.active_mode === 'live'
              ? 'Live Sarvam AI (STT + Translate + TTS)'
              : 'Demo Mode (Simulated STT/Translation + Browser Speech)'}
          </span>
        </div>
      </div>

      {/* Prominent Voice Capture Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col items-center text-center space-y-4">
        <div className="relative">
          {recorder.isRecording && (
            <span className="absolute inset-0 rounded-full bg-red-400 animate-pulse-ring" />
          )}
          <button
            type="button"
            onClick={handleMicToggle}
            disabled={processingState === 'processing'}
            className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full text-white shadow-md transition ${
              recorder.isRecording
                ? 'bg-red-600 hover:bg-red-700'
                : processingState === 'processing'
                  ? 'bg-slate-400 cursor-wait'
                  : 'bg-teal-600 hover:bg-teal-700'
            }`}
            aria-label={recorder.isRecording ? 'Stop recording' : 'Start speaking'}
          >
            {processingState === 'processing' ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : recorder.isRecording ? (
              <Square className="h-7 w-7" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            {recorder.isRecording
              ? `Listening (${recorder.durationSec}s / ${MAX_RECORDING_SECONDS}s — ${Math.max(0, MAX_RECORDING_SECONDS - recorder.durationSec)}s left)... Tap to stop & translate`
              : processingState === 'processing'
                ? 'Processing speech & translation...'
                : processingState === 'speaking'
                  ? 'Speaking translated audio...'
                  : `Tap microphone to speak as ${activeSpeaker === 'patient' ? 'Patient' : 'Doctor'} (max ${MAX_RECORDING_SECONDS}s)`}
          </p>
          <p className="text-xs text-slate-500">
            Translating {getLangName(sourceLang)} → {getLangName(targetLang)}
          </p>
        </div>

        {/* Text Input Fallback */}
        <form onSubmit={handleSendText} className="w-full max-w-2xl space-y-1 pt-2">
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={MAX_TRANSLATE_CHARS}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={`Or type ${activeSpeaker} message in ${getLangName(sourceLang)}...`}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!textInput.trim() || processingState === 'processing'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </div>
          <p className="text-right text-[11px] text-slate-400">
            {textInput.length}/{MAX_TRANSLATE_CHARS} characters
          </p>
        </form>

        {/* Quick Sample Phrases for Instant Exploration */}
        <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="text-[11px] font-medium text-slate-400">Quick sample:</span>
          {getDemoQuickSamples(activeSpeaker, sourceLang).map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setTextInput(sample)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 hover:border-teal-400 hover:text-teal-700 transition"
            >
              {sample}
            </button>
          ))}
        </div>

        {(error || recorder.micError) && (
          <div className="w-full max-w-2xl flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error || recorder.micError}</span>
          </div>
        )}

        {limitNotice && (
          <div className="w-full max-w-2xl flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-left text-sm text-teal-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-teal-600" />
            <span>{limitNotice}</span>
          </div>
        )}

        {demoNote && (
          <div className="w-full max-w-2xl flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{demoNote}</span>
          </div>
        )}
      </div>

      {/* Conversation Thread */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Conversation Transcript & Translation
          </h3>
          {activeConversationId && (
            <span className="text-xs text-slate-500">Session #{activeConversationId}</span>
          )}
        </div>

        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No messages yet. Tap the microphone or type a message above to start a bilingual
            consultation.
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => {
              const isPatient = m.speaker === 'patient'
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-4 ${
                    isPatient
                      ? 'border-teal-200 bg-teal-50/40'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isPatient
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-slate-900 text-white'
                        }`}
                      >
                        {isPatient ? (
                          <User className="h-3 w-3" />
                        ) : (
                          <Stethoscope className="h-3 w-3" />
                        )}
                        {isPatient ? 'Patient' : 'Doctor'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {getLangName(m.source_language)} → {getLangName(m.target_language)}
                      </span>
                      {Boolean(m.is_demo) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          Demo
                        </span>
                      )}
                    </div>
                    <AudioPlayerButton
                      audioBase64={m.audio_base64}
                      text={m.translated_text}
                      languageCode={m.target_language}
                      label="Play Translation"
                      compact
                      isLiveMode={status?.active_mode === 'live'}
                      onRequireLiveConfirm={confirmLiveCreditUse}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-white p-3 border border-slate-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                        Original ({m.source_language})
                      </p>
                      <p className="text-sm text-slate-900">{m.original_text}</p>
                    </div>
                    <div className="rounded-xl bg-white p-3 border border-teal-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-600 mb-1">
                        Translated ({m.target_language})
                      </p>
                      <p className="text-sm font-medium text-slate-900">{m.translated_text}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showLiveConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="live-credit-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 id="live-credit-confirm-title" className="text-base font-semibold text-slate-900">
                  Confirm Live Sarvam AI Request
                </h3>
                <p className="text-sm text-slate-600">
                  Live Mode is active. This request will call Sarvam AI and consume API credits.
                  You will only be asked once during this browser session.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleLiveConfirmChoice(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleLiveConfirmChoice(true)}
                className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Confirm &amp; Proceed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
